from django.db import models
from django.conf import settings
from django.utils import timezone
from decimal import Decimal


class PaymentMode(models.TextChoices):
    """
    Supported payment modes for counter orders and shop expenses.
    Left nullable on existing records so historical data is never misclassified.
    """
    CASH = 'CASH', 'Cash'
    UPI = 'UPI', 'UPI'


class MenuItem(models.Model):
    """
    Represents food and beverage items sold in the shop.
    Stores current selling price and ingredient/preparation cost price.
    """
    name = models.CharField(max_length=150, unique=True, verbose_name="Item Name")
    category = models.CharField(max_length=100, db_index=True, verbose_name="Category")
    selling_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Current Selling Price"
    )
    cost_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Current Cost Price (COGS)"
    )
    is_available = models.BooleanField(
        default=True,
        db_index=True,
        verbose_name="Available in POS"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Menu Item"
        verbose_name_plural = "Menu Items"
        ordering = ["category", "name"]

    def __str__(self):
        status = "" if self.is_available else " (Unavailable)"
        return f"{self.name} - ₹{self.selling_price}{status}"

    @property
    def unit_profit(self):
        return self.selling_price - self.cost_price


class Order(models.Model):
    """
    Represents a customer order placed manually by shop staff at the counter.
    Order totals and costs are computed automatically by the server.
    """
    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        DELIVERED = 'DELIVERED', 'Delivered'
        CANCELLED = 'CANCELLED', 'Cancelled'

    order_number = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        verbose_name="Order Number"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
        verbose_name="Staff / Cashier"
    )
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
        verbose_name="Order Status"
    )
    payment_mode = models.CharField(
        max_length=10,
        choices=PaymentMode.choices,
        null=True,
        blank=True,
        default=None,
        db_index=True,
        verbose_name="Payment Mode"
    )
    notes = models.TextField(
        blank=True,
        default='',
        verbose_name="Customer / Order Notes"
    )
    subtotal = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Subtotal (₹)"
    )
    discount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Discount (₹)"
    )
    total_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Total Charged (₹)"
    )
    total_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Total COGS (₹)"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    delivered_at = models.DateTimeField(null=True, blank=True, verbose_name="Delivered Timestamp")

    class Meta:
        verbose_name = "Order"
        verbose_name_plural = "Orders"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
        ]

    def __str__(self):
        return f"{self.order_number} ({self.get_status_display()}) - ₹{self.total_amount}"

    @property
    def gross_profit(self):
        """Gross profit = Total revenue - Cost of Goods Sold"""
        return self.total_amount - self.total_cost


class OrderItem(models.Model):
    """
    Line items within an order.
    CRITICAL: Captures a permanent snapshot of selling_price and cost_price
    at the exact moment the order was placed. Subsequent changes to MenuItem
    do NOT modify historical sales or profit metrics.
    """
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items"
    )
    menu_item = models.ForeignKey(
        MenuItem,
        on_delete=models.PROTECT,
        related_name="order_items"
    )
    quantity = models.PositiveIntegerField(default=1, verbose_name="Quantity")
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Historical Unit Price (₹)"
    )
    unit_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Historical Unit Cost (₹)"
    )
    subtotal_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Line Subtotal Price (₹)"
    )
    subtotal_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Line Subtotal Cost (₹)"
    )

    class Meta:
        verbose_name = "Order Item"
        verbose_name_plural = "Order Items"
        ordering = ["id"]

    def __str__(self):
        return f"{self.quantity}x {self.menu_item.name} @ ₹{self.unit_price}"


class Expense(models.Model):
    """
    Operational expenses incurred by the business (groceries, rent, bills, supplies).
    Used directly in Net Profit calculations: Net Profit = Gross Profit - Total Expenses.
    """
    class Category(models.TextChoices):
        RAW_MATERIALS = 'RAW_MATERIALS', 'Raw Materials / Groceries'
        UTILITIES = 'UTILITIES', 'Utilities (Electricity/Water/Gas)'
        MAINTENANCE = 'MAINTENANCE', 'Equipment & Maintenance'
        SALARY = 'SALARY', 'Wages & Salaries'
        RENT = 'RENT', 'Shop Rent'
        OTHER = 'OTHER', 'Other Operating Expenses'

    title = models.CharField(max_length=200, verbose_name="Expense Title")
    category = models.CharField(
        max_length=25,
        choices=Category.choices,
        default=Category.OTHER,
        db_index=True,
        verbose_name="Category"
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name="Amount (₹)"
    )
    payment_mode = models.CharField(
        max_length=10,
        choices=PaymentMode.choices,
        null=True,
        blank=True,
        default=None,
        db_index=True,
        verbose_name="Payment Mode"
    )
    date = models.DateField(default=timezone.now, db_index=True, verbose_name="Expense Date")
    notes = models.TextField(blank=True, default='', verbose_name="Notes / Reference")
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_expenses",
        verbose_name="Recorded By"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Expense"
        verbose_name_plural = "Expenses"
        ordering = ["-date", "-created_at"]

    def __str__(self):
        return f"{self.title} - ₹{self.amount} ({self.date})"


class DailyClosing(models.Model):
    """
    Immutable confirmed Daily Closing & Cash/UPI Reconciliation record for a business date.
    Unique on business_date to prevent duplicate closings or silent overwrites.
    """
    business_date = models.DateField(
        unique=True,
        db_index=True,
        verbose_name="Business Date"
    )
    opening_cash = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Opening Cash Balance (₹)"
    )
    total_orders_delivered = models.PositiveIntegerField(
        default=0,
        verbose_name="Total Orders Delivered"
    )
    total_sales = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Total Delivered Sales (₹)"
    )
    total_cogs = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Total COGS (₹)"
    )
    cash_sales = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Cash Sales (₹)"
    )
    upi_sales = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="UPI Sales (₹)"
    )
    unspecified_sales = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Unspecified Payment Sales (₹)"
    )
    total_expenses = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Total Expenses (₹)"
    )
    cash_expenses = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Cash Expenses (₹)"
    )
    upi_expenses = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="UPI Expenses (₹)"
    )
    expected_closing_cash = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Expected Closing Cash (₹)"
    )
    actual_cash_counted = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Actual Cash Counted (₹)"
    )
    cash_difference = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Cash Difference (₹)"
    )
    actual_upi_received = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Actual UPI Received (₹)"
    )
    upi_difference = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="UPI Difference (₹)"
    )
    net_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        verbose_name="Net Profit (₹)"
    )
    notes = models.TextField(blank=True, default='', verbose_name="Closing Notes")
    closed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="daily_closings",
        verbose_name="Confirmed By"
    )
    confirmed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Daily Closing"
        verbose_name_plural = "Daily Closings"
        ordering = ["-business_date"]

    def __str__(self):
        return f"Closing {self.business_date} - Sales ₹{self.total_sales} | Net Profit ₹{self.net_profit}"

