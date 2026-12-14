from decimal import Decimal
from datetime import date
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.authentication.models import CustomUser
from apps.business.models import MenuItem, Order, OrderItem, Expense
from apps.integrations.models import SyncLog
from apps.integrations.services import GoogleSheetsService


class IntegrationsTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Create Admin user
        self.admin_user = CustomUser.objects.create_superuser(
            email='admin_sync@crunzo.com',
            full_name='Admin Sync Tester',
            password='TestPassword@123',
            role=CustomUser.Role.ADMIN
        )

        # Create Staff user
        self.staff_user = CustomUser.objects.create_user(
            email='staff_sync@crunzo.com',
            full_name='Staff Sync Tester',
            password='TestPassword@123',
            role=CustomUser.Role.STAFF
        )

        # Create sample menu items
        self.item1 = MenuItem.objects.create(
            name='Sync Burger',
            category='Burgers',
            selling_price=Decimal('150.00'),
            cost_price=Decimal('60.00'),
            is_available=True
        )
        self.item2 = MenuItem.objects.create(
            name='Sync Soda',
            category='Beverages',
            selling_price=Decimal('50.00'),
            cost_price=Decimal('15.00'),
            is_available=True
        )

        # Create delivered order
        self.delivered_order = Order.objects.create(
            order_number='ORD-SYNC-001',
            created_by=self.staff_user,
            status=Order.Status.DELIVERED,
            subtotal=Decimal('200.00'),
            discount=Decimal('0.00'),
            total_amount=Decimal('200.00'),
            total_cost=Decimal('75.00')
        )
        OrderItem.objects.create(
            order=self.delivered_order,
            menu_item=self.item1,
            quantity=1,
            unit_price=Decimal('150.00'),
            unit_cost=Decimal('60.00'),
            subtotal_price=Decimal('150.00'),
            subtotal_cost=Decimal('60.00')
        )

        # Create sample expense
        self.expense = Expense.objects.create(
            title='Sync Packaging Restock',
            category=Expense.Category.RAW_MATERIALS,
            amount=Decimal('45.00'),
            date=timezone.now().date(),
            recorded_by=self.admin_user,
            notes='Test packaging box order'
        )

    def test_service_data_extraction(self):
        """Verify GoogleSheetsService accurately aggregates data from models."""
        service = GoogleSheetsService()

        # Sales data
        headers, sales_rows = service.get_sales_data(days=5)
        self.assertIn("Delivered Orders", headers)
        self.assertIn("Gross Sales (₹)", headers)
        self.assertGreaterEqual(len(sales_rows), 1)

        # Expenses data
        e_headers, exp_rows = service.get_expenses_data()
        self.assertIn("Title", e_headers)
        self.assertIn("Amount (₹)", e_headers)
        self.assertEqual(len(exp_rows), 1)
        self.assertEqual(exp_rows[0][2], 'Sync Packaging Restock')

        # Menu data
        m_headers, menu_rows = service.get_menu_data()
        self.assertIn("Item Name", m_headers)
        self.assertEqual(len(menu_rows), 2)

    def test_service_simulated_sync(self):
        """When credentials are not set in .env, service gracefully falls back to simulation mode."""
        service = GoogleSheetsService()
        self.assertFalse(service.is_configured())

        # Test sales sync
        res = service.sync_sales(user=self.admin_user)
        self.assertEqual(res['status'], 'simulated')
        self.assertEqual(res['mode'], 'simulation')
        self.assertIn('log_id', res)

        # Verify SyncLog was created
        log = SyncLog.objects.get(id=res['log_id'])
        self.assertEqual(log.status, SyncLog.SyncStatus.SIMULATED)
        self.assertEqual(log.sync_type, SyncLog.SyncType.SALES_SUMMARY)
        self.assertEqual(log.synced_by, self.admin_user)

    def test_service_sync_all(self):
        """Test full multi-worksheet sync."""
        service = GoogleSheetsService()
        res = service.sync_all(user=self.admin_user)
        self.assertIn(res['status'], ['simulated', 'success'])
        self.assertGreater(res['total_rows_synced'], 0)

    def test_status_endpoint_security(self):
        """Unauthenticated and Staff users should be forbidden from accessing status."""
        url = reverse('sheets-status')

        # Unauthenticated
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Staff user
        self.client.force_authenticate(user=self.staff_user)
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin user
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('is_configured', res.data)
        self.assertIn('recent_syncs', res.data)

    def test_sync_trigger_endpoints(self):
        """Admin user can trigger sales, expenses, and full sync."""
        self.client.force_authenticate(user=self.admin_user)

        # Sales sync
        res = self.client.post(reverse('sheets-sync-sales'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('rows_synced', res.data)

        # Expenses sync
        res = self.client.post(reverse('sheets-sync-expenses'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('rows_synced', res.data)

        # All sync
        res = self.client.post(reverse('sheets-sync-all'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('total_rows_synced', res.data)

    def test_csv_export_endpoint(self):
        """Test direct on-demand CSV streaming for Sales, Expenses, and Menu."""
        self.client.force_authenticate(user=self.admin_user)
        url = reverse('direct-csv-export')

        # Sales CSV
        res = self.client.get(f"{url}?type=sales")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'text/csv; charset=utf-8')
        self.assertIn('attachment; filename="crunzo_daily_sales_', res['Content-Disposition'])
        content = res.content.decode('utf-8')
        self.assertIn('Gross Sales (₹)', content)

        # Expenses CSV
        res = self.client.get(f"{url}?type=expenses")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('Sync Packaging Restock', res.content.decode('utf-8'))

        # Menu CSV
        res = self.client.get(f"{url}?type=menu")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('Sync Burger', res.content.decode('utf-8'))

        # Invalid type
        res = self.client.get(f"{url}?type=unknown")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_excel_export_endpoint(self):
        """Test direct on-demand Excel (.xlsx) streaming for Sales, Expenses, and Menu."""
        import openpyxl
        import io

        url = reverse('direct-excel-export')

        # Security check: Unauthenticated rejected
        unauth_res = self.client.get(f"{url}?type=sales")
        self.assertEqual(unauth_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Security check: Staff role rejected
        self.client.force_authenticate(user=self.staff_user)
        staff_res = self.client.get(f"{url}?type=sales")
        self.assertEqual(staff_res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin access
        self.client.force_authenticate(user=self.admin_user)

        # 1. Sales Excel
        res_sales = self.client.get(f"{url}?type=sales")
        self.assertEqual(res_sales.status_code, status.HTTP_200_OK)
        self.assertEqual(res_sales['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        self.assertIn('attachment; filename="crunzo_sales_report_', res_sales['Content-Disposition'])
        wb_sales = openpyxl.load_workbook(io.BytesIO(res_sales.content))
        self.assertIn("Daily P&L Summary", wb_sales.sheetnames)
        self.assertIn("Order Details", wb_sales.sheetnames)

        # 2. Expenses Excel
        res_exp = self.client.get(f"{url}?type=expenses")
        self.assertEqual(res_exp.status_code, status.HTTP_200_OK)
        self.assertEqual(res_exp['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        self.assertIn('attachment; filename="crunzo_expense_ledger_', res_exp['Content-Disposition'])
        wb_exp = openpyxl.load_workbook(io.BytesIO(res_exp.content))
        self.assertIn("Expense Ledger", wb_exp.sheetnames)
        self.assertIn("Category Breakdown", wb_exp.sheetnames)

        # 3. Menu Excel
        res_menu = self.client.get(f"{url}?type=menu")
        self.assertEqual(res_menu.status_code, status.HTTP_200_OK)
        self.assertEqual(res_menu['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        self.assertIn('attachment; filename="crunzo_menu_catalog_', res_menu['Content-Disposition'])
        wb_menu = openpyxl.load_workbook(io.BytesIO(res_menu.content))
        self.assertIn("Menu Catalog", wb_menu.sheetnames)

        # 4. Invalid type
        res_inv = self.client.get(f"{url}?type=invalid_type")
        self.assertEqual(res_inv.status_code, status.HTTP_400_BAD_REQUEST)

    def test_apps_script_provider_and_detection(self):
        """Verify has_apps_script and strict provider hierarchy."""
        service = GoogleSheetsService()
        
        # Default: no credentials
        service.client = None
        service.sheet_id = None
        service.apps_script_url = None
        service.apps_script_secret = None
        self.assertFalse(service.has_apps_script())
        self.assertEqual(service.get_active_provider(), "simulation")

        # URL only -> still False (requires BOTH URL and Secret)
        service.apps_script_url = "https://script.google.com/macros/s/test/exec"
        service.apps_script_secret = ""
        self.assertFalse(service.has_apps_script())
        self.assertEqual(service.get_active_provider(), "simulation")

        # Secret only -> still False
        service.apps_script_url = ""
        service.apps_script_secret = "secret123"
        self.assertFalse(service.has_apps_script())
        self.assertEqual(service.get_active_provider(), "simulation")

        # Both URL and Secret -> True, provider is apps_script
        service.apps_script_url = "https://script.google.com/macros/s/test/exec"
        service.apps_script_secret = "secret123"
        self.assertTrue(service.has_apps_script())
        self.assertEqual(service.get_active_provider(), "apps_script")

        # When Service Account is ALSO configured -> Service Account takes precedence
        service.client = object()  # dummy client
        service.sheet_id = "sheet_123"
        self.assertTrue(service.has_service_account())
        self.assertEqual(service.get_active_provider(), "service_account")

    def test_apps_script_ping_diagnostic(self):
        """Verify non-destructive ping diagnostic for Apps Script."""
        from unittest.mock import patch, MagicMock
        service = GoogleSheetsService()
        service.apps_script_url = "https://script.google.com/macros/s/test/exec"
        service.apps_script_secret = "secret123"

        # Mock successful ping
        with patch('requests.post') as mock_post:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.headers = {'content-type': 'application/json'}
            mock_resp.json.return_value = {
                "status": "success",
                "message": "pong",
                "spreadsheet_title": "CRUNZO Live Sheet"
            }
            mock_post.return_value = mock_resp

            diag = service.test_apps_script_connection()
            self.assertTrue(diag['success'])
            self.assertEqual(diag['spreadsheet_title'], "CRUNZO Live Sheet")

        # Mock HTML login redirect (Google auth challenge)
        with patch('requests.post') as mock_post:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.headers = {'content-type': 'text/html; charset=utf-8'}
            mock_post.return_value = mock_resp

            diag = service.test_apps_script_connection()
            self.assertFalse(diag['success'])
            self.assertIn("HTML login redirect", diag['error'])

    def test_sync_all_strict_aggregation_and_menu_failure(self):
        """
        Verify sync_all() passes user=user to all sub-syncs,
        and reflects failure when Menu sync fails.
        """
        from unittest.mock import patch, MagicMock
        service = GoogleSheetsService()
        service.client = None
        service.sheet_id = None
        service.apps_script_url = "https://script.google.com/macros/s/test/exec"
        service.apps_script_secret = "secret123"

        # Simulate: Sales & Expenses succeed, but Menu fails
        with patch('requests.post') as mock_post:
            def side_effect(url, json=None, **kwargs):
                resp = MagicMock()
                resp.status_code = 200
                resp.headers = {'content-type': 'application/json'}
                if json.get('sync_type') == 'MENU_CATALOG':
                    resp.json.return_value = {"status": "error", "message": "Menu tab locked"}
                else:
                    resp.json.return_value = {"status": "success", "spreadsheet_title": "CRUNZO Live"}
                return resp

            mock_post.side_effect = side_effect

            res = service.sync_all(user=self.admin_user)
            self.assertEqual(res['status'], 'error')
            self.assertEqual(res['sales_sync']['status'], 'success')
            self.assertEqual(res['expenses_sync']['status'], 'success')
            self.assertEqual(res['menu_sync']['status'], 'error')

            # Verify overall SyncLog was recorded as FAILED
            all_log = SyncLog.objects.get(id=res['log_id'])
            self.assertEqual(all_log.status, SyncLog.SyncStatus.FAILED)
            self.assertEqual(all_log.synced_by, self.admin_user)
            self.assertIn("Menu tab locked", all_log.error_message)

    def test_sheets_test_connection_endpoint_security(self):
        """Verify POST /api/integrations/sheets/test-connection/ permissions."""
        url = reverse('sheets-test-connection')

        # Unauthenticated
        res = self.client.post(url)
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Staff user
        self.client.force_authenticate(user=self.staff_user)
        res = self.client.post(url)
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin user (in simulation mode)
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.post(url)
        # Should return HTTP 400 when no provider is configured
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(res.data['success'])
        self.assertEqual(res.data['provider'], 'simulation')

    def test_status_endpoint_never_leaks_secret(self):
        """Verify GET /api/integrations/sheets/status/ never exposes secret."""
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.get(reverse('sheets-status'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('secret', res.data)
        self.assertNotIn('apps_script_secret', res.data)
        self.assertIn('has_apps_script', res.data)
        self.assertIn('has_service_account', res.data)
        self.assertIn('provider', res.data)


