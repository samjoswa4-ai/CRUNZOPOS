from django.contrib import admin
from .models import MenuItem, Order, OrderItem, Expense, DailyClosing


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'selling_price', 'cost_price', 'is_available', 'created_at')
    list_filter = ('category', 'is_available')
    search_fields = ('name', 'category')
    list_editable = ('selling_price', 'cost_price', 'is_available')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ('menu_item', 'quantity', 'unit_price', 'unit_cost', 'subtotal_price', 'subtotal_cost')
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'status', 'payment_mode', 'total_amount', 'total_cost', 'created_by', 'created_at', 'delivered_at')
    list_filter = ('status', 'payment_mode', 'created_at')
    search_fields = ('order_number', 'notes')
    readonly_fields = ('order_number', 'subtotal', 'discount', 'total_amount', 'total_cost', 'created_at', 'updated_at', 'delivered_at')
    inlines = [OrderItemInline]


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'payment_mode', 'amount', 'date', 'recorded_by', 'created_at')
    list_filter = ('category', 'payment_mode', 'date')
    search_fields = ('title', 'notes')


@admin.register(DailyClosing)
class DailyClosingAdmin(admin.ModelAdmin):
    list_display = (
        'business_date', 'total_orders_delivered', 'total_sales',
        'cash_sales', 'upi_sales', 'total_expenses', 'expected_closing_cash',
        'actual_cash_counted', 'cash_difference', 'upi_difference', 'net_profit', 'closed_by', 'confirmed_at'
    )
    list_filter = ('business_date',)
    readonly_fields = ('confirmed_at',)

