from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from decimal import Decimal

from .models import MenuItem, Order, OrderItem, Expense, DailyClosing

User = get_user_model()


class BusinessDomainAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Admin user
        self.admin = User.objects.create_superuser(
            email='admin@crunzo.com',
            password='AdminPassword123!',
            full_name='CRUNZO Admin',
            role=User.Role.ADMIN
        )

        # Staff user
        self.staff = User.objects.create_user(
            email='staff@crunzo.com',
            password='StaffPassword123!',
            full_name='Counter Staff',
            role=User.Role.STAFF
        )

        # Obtain tokens
        res_admin = self.client.post('/api/auth/login/', {'email': 'admin@crunzo.com', 'password': 'AdminPassword123!'})
        self.admin_token = res_admin.data['access']

        res_staff = self.client.post('/api/auth/login/', {'email': 'staff@crunzo.com', 'password': 'StaffPassword123!'})
        self.staff_token = res_staff.data['access']

        # Seed Menu Items
        self.burger = MenuItem.objects.create(
            name='Crispy Chicken Burger',
            category='Burgers',
            selling_price=Decimal('150.00'),
            cost_price=Decimal('80.00'),
            is_available=True
        )

        self.coffee = MenuItem.objects.create(
            name='Cold Coffee',
            category='Beverages',
            selling_price=Decimal('80.00'),
            cost_price=Decimal('30.00'),
            is_available=True
        )

        self.unavailable_item = MenuItem.objects.create(
            name='Special Sundae',
            category='Desserts',
            selling_price=Decimal('120.00'),
            cost_price=Decimal('50.00'),
            is_available=False
        )

    # 1. MenuItem Tests & Permissions
    def test_staff_can_list_menu_items_but_cannot_create(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        # Staff can list
        list_res = self.client.get('/api/menu-items/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 2)  # only available items by default

        # Staff cannot create
        create_res = self.client.post('/api/menu-items/', {
            'name': 'Fries',
            'category': 'Sides',
            'selling_price': '70.00',
            'cost_price': '25.00'
        })
        self.assertEqual(create_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_and_manage_menu_items(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        res = self.client.post('/api/menu-items/', {
            'name': 'French Fries',
            'category': 'Sides',
            'selling_price': '70.00',
            'cost_price': '25.00',
            'is_available': True
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['unit_profit'], '45.00')

    # 2. Manual Order Creation & Automated Calculation
    def test_order_creation_with_multiple_items_and_automated_totals(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        payload = {
            'items': [
                {'menu_item_id': self.burger.id, 'quantity': 2},
                {'menu_item_id': self.coffee.id, 'quantity': 1}
            ],
            'notes': 'Table 4 - Less sugar in coffee',
            'discount': '30.00'
        }
        res = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        order_data = res.data
        self.assertTrue(order_data['order_number'].startswith('CRZ-'))
        self.assertEqual(order_data['status'], 'PENDING')
        self.assertEqual(order_data['created_by_name'], 'Counter Staff')

        # Calculations:
        # Subtotal = (2 * 150) + (1 * 80) = 380.00
        # Discount = 30.00
        # Total Amount = 380.00 - 30.00 = 350.00
        # Total Cost (COGS) = (2 * 80) + (1 * 30) = 190.00
        # Gross Profit = 350.00 - 190.00 = 160.00
        self.assertEqual(order_data['subtotal'], '380.00')
        self.assertEqual(order_data['discount'], '30.00')
        self.assertEqual(order_data['total_amount'], '350.00')
        self.assertEqual(order_data['total_cost'], '190.00')
        self.assertEqual(order_data['gross_profit'], '160.00')
        self.assertEqual(len(order_data['items']), 2)

    def test_order_rejects_unavailable_item(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        payload = {
            'items': [
                {'menu_item_id': self.unavailable_item.id, 'quantity': 1}
            ]
        }
        res = self.client.post('/api/orders/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('items', res.data)

    # 3. Historical Price and Cost Preservation
    def test_historical_price_and_cost_preservation_on_menu_item_update(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        # Place order at initial price (₹150 / ₹80)
        res = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 1}]
        }, format='json')
        order_id = res.data['id']
        line_item_id = res.data['items'][0]['id']

        # Admin updates MenuItem price and cost substantially
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        patch_res = self.client.patch(f'/api/menu-items/{self.burger.id}/', {
            'selling_price': '220.00',
            'cost_price': '115.00'
        }, format='json')
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)

        # Retrieve historical order - must remain unaffected
        get_res = self.client.get(f'/api/orders/{order_id}/')
        order_data = get_res.data
        self.assertEqual(order_data['total_amount'], '150.00')
        self.assertEqual(order_data['total_cost'], '80.00')

        line_item = OrderItem.objects.get(id=line_item_id)
        self.assertEqual(line_item.unit_price, Decimal('150.00'))
        self.assertEqual(line_item.unit_cost, Decimal('80.00'))

    # 4. Status State Machine
    def test_order_status_transitions(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        order_res = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.coffee.id, 'quantity': 1}]
        }, format='json')
        order_id = order_res.data['id']

        # Transition to DELIVERED
        deliver_res = self.client.patch(f'/api/orders/{order_id}/status/', {
            'status': 'DELIVERED'
        }, format='json')
        self.assertEqual(deliver_res.status_code, status.HTTP_200_OK)
        self.assertEqual(deliver_res.data['status'], 'DELIVERED')
        self.assertIsNotNone(deliver_res.data['delivered_at'])

        # Attempting to change a DELIVERED order must fail
        lock_res = self.client.patch(f'/api/orders/{order_id}/status/', {
            'status': 'CANCELLED'
        }, format='json')
        self.assertEqual(lock_res.status_code, status.HTTP_400_BAD_REQUEST)

    # 5. Financial Reporting Engine & Net Profit Calculations
    def test_financial_report_calculations_and_duplicate_prevention(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')

        # 1. Delivered Order: 2 Burgers (Revenue = 300, COGS = 160)
        res1 = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 2}]
        }, format='json')
        self.client.patch(f"/api/orders/{res1.data['id']}/status/", {'status': 'DELIVERED'})

        # 2. Pending Order: 1 Coffee (Revenue = 80, COGS = 30) - NOT DELIVERED
        self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.coffee.id, 'quantity': 1}]
        }, format='json')

        # 3. Cancelled Order: 1 Burger (Revenue = 150, COGS = 80) - CANCELLED
        res3 = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 1}]
        }, format='json')
        self.client.patch(f"/api/orders/{res3.data['id']}/status/", {'status': 'CANCELLED'})

        # 4. Log Operational Expense: ₹50 for Milk
        self.client.post('/api/expenses/', {
            'title': 'Fresh Milk Delivery',
            'category': 'RAW_MATERIALS',
            'amount': '50.00',
            'date': timezone.now().strftime('%Y-%m-%d')
        }, format='json')

        # Staff cannot access financial reports
        staff_rep = self.client.get('/api/reports/daily/')
        self.assertEqual(staff_rep.status_code, status.HTTP_403_FORBIDDEN)

        # Admin accesses daily report
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        today_str = timezone.now().strftime('%Y-%m-%d')
        report_res = self.client.get(f'/api/reports/daily/?date={today_str}')

        self.assertEqual(report_res.status_code, status.HTTP_200_OK)
        fin = report_res.data['financials']
        metrics = report_res.data['order_metrics']

        # Verified Business Arithmetic:
        # Gross Sales: STRICTLY Delivered = ₹300.00 (Pending ₹80 & Cancelled ₹150 must NOT be counted!)
        # COGS: STRICTLY Delivered = ₹160.00
        # Gross Profit: 300.00 - 160.00 = ₹140.00
        # Expenses: ₹50.00
        # Net Profit: 140.00 - 50.00 = ₹90.00
        self.assertEqual(fin['gross_sales'], '300.00')
        self.assertEqual(fin['cost_of_goods_sold'], '160.00')
        self.assertEqual(fin['gross_profit'], '140.00')
        self.assertEqual(fin['total_expenses'], '50.00')
        self.assertEqual(fin['net_profit'], '90.00')

        # Operational Metrics
        self.assertEqual(metrics['delivered_orders'], 1)
        self.assertEqual(metrics['pending_orders'], 1)
        self.assertEqual(metrics['cancelled_orders'], 1)
        self.assertEqual(metrics['total_orders_placed'], 3)

    def test_summary_report_date_range(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        today_str = timezone.now().strftime('%Y-%m-%d')
        res = self.client.get(f'/api/reports/summary/?start_date={today_str}&end_date={today_str}')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('summary', res.data)
        self.assertIn('timeline', res.data)

    # 6. Payment Mode Tracking & Daily Closing Reconciliation
    def test_payment_mode_tracking_preserves_unspecified_orders(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')

        # Order 1: Created without payment_mode (legacy / unspecified) -> must remain None
        res_legacy = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.coffee.id, 'quantity': 1}]
        }, format='json')
        self.assertEqual(res_legacy.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(res_legacy.data['payment_mode'])
        self.client.patch(f"/api/orders/{res_legacy.data['id']}/status/", {'status': 'DELIVERED'})

        # Order 2: Placed as CASH
        res_cash = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 1}],
            'payment_mode': 'CASH'
        }, format='json')
        self.assertEqual(res_cash.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_cash.data['payment_mode'], 'CASH')
        self.client.patch(f"/api/orders/{res_cash.data['id']}/status/", {'status': 'DELIVERED'})

        # Order 3: Placed without payment_mode, recorded as UPI when marked DELIVERED
        res_upi = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 2}]
        }, format='json')
        self.assertEqual(res_upi.status_code, status.HTTP_201_CREATED)
        deliver_upi = self.client.patch(
            f"/api/orders/{res_upi.data['id']}/status/",
            {'status': 'DELIVERED', 'payment_mode': 'UPI'},
            format='json'
        )
        self.assertEqual(deliver_upi.status_code, status.HTTP_200_OK)
        self.assertEqual(deliver_upi.data['payment_mode'], 'UPI')

        # Verify summary counts Cash, UPI, and Unspecified separately without misclassifying
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        today_str = timezone.now().strftime('%Y-%m-%d')
        summary_res = self.client.get(f'/api/closings/summary/?date={today_str}')
        self.assertEqual(summary_res.status_code, status.HTTP_200_OK)
        metrics = summary_res.data['live_metrics']

        # Coffee=80 (None), Burger=150 (CASH), 2x Burger=300 (UPI) => Total=530
        self.assertEqual(metrics['total_orders_delivered'], 3)
        self.assertEqual(metrics['total_sales'], '530.00')
        self.assertEqual(metrics['cash_sales'], '150.00')
        self.assertEqual(metrics['upi_sales'], '300.00')
        self.assertEqual(metrics['unspecified_sales'], '80.00')

    def test_daily_closing_calculations_permissions_and_duplicate_prevention(self):
        today_str = timezone.now().strftime('%Y-%m-%d')

        # Staff creates Cash order (₹300, cost ₹160), UPI order (₹160, cost ₹60), and Pending Cash order (₹80)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        o_cash = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.burger.id, 'quantity': 2}],
            'payment_mode': 'CASH'
        }, format='json')
        self.client.patch(f"/api/orders/{o_cash.data['id']}/status/", {'status': 'DELIVERED'})

        o_upi = self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.coffee.id, 'quantity': 2}],
            'payment_mode': 'UPI'
        }, format='json')
        self.client.patch(f"/api/orders/{o_upi.data['id']}/status/", {'status': 'DELIVERED'})

        # Pending order must NOT be included in sales
        self.client.post('/api/orders/', {
            'items': [{'menu_item_id': self.coffee.id, 'quantity': 1}],
            'payment_mode': 'CASH'
        }, format='json')

        # Cash expense ₹50 + UPI expense ₹40 => Total expenses = ₹90, Cash expenses = ₹50
        self.client.post('/api/expenses/', {
            'title': 'Ice & Bags',
            'category': 'OTHER',
            'amount': '50.00',
            'payment_mode': 'CASH',
            'date': today_str
        }, format='json')
        self.client.post('/api/expenses/', {
            'title': 'Electricity Recharge',
            'category': 'UTILITIES',
            'amount': '40.00',
            'payment_mode': 'UPI',
            'date': today_str
        }, format='json')

        # Staff forbidden from accessing Daily Closing endpoints
        self.assertEqual(self.client.get('/api/closings/summary/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/closings/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post('/api/closings/', {}, format='json').status_code, status.HTTP_403_FORBIDDEN)

        # Admin previews closing with opening_cash = 500.00
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        prev_res = self.client.get(f'/api/closings/summary/?date={today_str}&opening_cash=500.00')
        self.assertEqual(prev_res.status_code, status.HTTP_200_OK)
        self.assertFalse(prev_res.data['is_closed'])
        lm = prev_res.data['live_metrics']

        # Expected Closing Cash = 500 + 300 - 50 = 750.00
        # Net Profit = (460 - 220) - 90 = 150.00
        self.assertEqual(lm['total_sales'], '460.00')
        self.assertEqual(lm['cash_sales'], '300.00')
        self.assertEqual(lm['upi_sales'], '160.00')
        self.assertEqual(lm['total_expenses'], '90.00')
        self.assertEqual(lm['cash_expenses'], '50.00')
        self.assertEqual(lm['expected_closing_cash'], '750.00')
        self.assertEqual(lm['net_profit'], '150.00')

        # Admin confirms Daily Closing (counted cash = 740 -> -10 shortage; actual UPI = 165 -> +5 excess)
        confirm_res = self.client.post('/api/closings/', {
            'business_date': today_str,
            'opening_cash': '500.00',
            'actual_cash_counted': '740.00',
            'actual_upi_received': '165.00',
            'notes': 'Shortage of 10 in drawer, 5 extra UPI tip'
        }, format='json')
        self.assertEqual(confirm_res.status_code, status.HTTP_201_CREATED)
        data = confirm_res.data
        self.assertEqual(data['total_orders_delivered'], 2)
        self.assertEqual(data['total_sales'], '460.00')
        self.assertEqual(data['cash_sales'], '300.00')
        self.assertEqual(data['upi_sales'], '160.00')
        self.assertEqual(data['total_expenses'], '90.00')
        self.assertEqual(data['cash_expenses'], '50.00')
        self.assertEqual(data['expected_closing_cash'], '750.00')
        self.assertEqual(data['actual_cash_counted'], '740.00')
        self.assertEqual(data['cash_difference'], '-10.00')
        self.assertEqual(data['actual_upi_received'], '165.00')
        self.assertEqual(data['upi_difference'], '5.00')
        self.assertEqual(data['net_profit'], '150.00')

        # Duplicate closing for the same business date MUST fail and NOT overwrite
        dup_res = self.client.post('/api/closings/', {
            'business_date': today_str,
            'opening_cash': '0.00',
            'actual_cash_counted': '0.00',
            'actual_upi_received': '0.00',
        }, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(DailyClosing.objects.filter(business_date=today_str).count(), 1)
        self.assertEqual(DailyClosing.objects.get(business_date=today_str).actual_cash_counted, Decimal('740.00'))

        # List closings returns the confirmed record
        list_res = self.client.get('/api/closings/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)

