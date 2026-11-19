from django.core.management.base import BaseCommand
from decimal import Decimal
from django.utils import timezone
from apps.business.models import MenuItem, Expense


class Command(BaseCommand):
    help = 'Seeds initial sample Menu Items and Expenses for CRUNZO'

    def handle(self, *args, **options):
        sample_items = [
            {'name': 'Crispy Chicken Burger', 'category': 'Burgers', 'selling_price': Decimal('150.00'), 'cost_price': Decimal('80.00')},
            {'name': 'Classic Veg Cheese Burger', 'category': 'Burgers', 'selling_price': Decimal('120.00'), 'cost_price': Decimal('55.00')},
            {'name': 'French Fries (Large)', 'category': 'Sides', 'selling_price': Decimal('80.00'), 'cost_price': Decimal('25.00')},
            {'name': 'Peri Peri Fries', 'category': 'Sides', 'selling_price': Decimal('95.00'), 'cost_price': Decimal('32.00')},
            {'name': 'Cold Coffee with Ice Cream', 'category': 'Beverages', 'selling_price': Decimal('85.00'), 'cost_price': Decimal('30.00')},
            {'name': 'Fresh Lemon Mint Cooler', 'category': 'Beverages', 'selling_price': Decimal('60.00'), 'cost_price': Decimal('18.00')},
            {'name': 'Chocolate Lava Cake', 'category': 'Desserts', 'selling_price': Decimal('110.00'), 'cost_price': Decimal('45.00')},
            {'name': 'Chicken Strips (4 pcs)', 'category': 'Snacks', 'selling_price': Decimal('140.00'), 'cost_price': Decimal('70.00')},
        ]

        created_count = 0
        for item_data in sample_items:
            _, created = MenuItem.objects.get_or_create(
                name=item_data['name'],
                defaults=item_data
            )
            if created:
                created_count += 1

        self.stdout.write(self.style.SUCCESS(f"Seeded {created_count} sample menu items."))

        # Seed sample expenses
        sample_expenses = [
            {'title': 'Vegetable & Bun Restock', 'category': Expense.Category.RAW_MATERIALS, 'amount': Decimal('850.00')},
            {'title': 'Cooking Oil & Sauces', 'category': Expense.Category.RAW_MATERIALS, 'amount': Decimal('600.00')},
            {'title': 'Electricity Bill (Shop)', 'category': Expense.Category.UTILITIES, 'amount': Decimal('1200.00')},
        ]

        exp_count = 0
        for exp_data in sample_expenses:
            _, created = Expense.objects.get_or_create(
                title=exp_data['title'],
                date=timezone.now().date(),
                defaults=exp_data
            )
            if created:
                exp_count += 1

        self.stdout.write(self.style.SUCCESS(f"Seeded {exp_count} sample expenses."))
