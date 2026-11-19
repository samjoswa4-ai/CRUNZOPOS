from django.contrib import admin
from .models import MenuItem, Order, OrderItem, Expense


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
    list_display = ('order_number', 'status', 'total_amount', 'total_cost', 'created_by', 'created_at', 'delivered_at')
    list_filter = ('status', 'created_at')
    search_fields = ('order_number', 'notes')
    readonly_fields = ('order_number', 'subtotal', 'discount', 'total_amount', 'total_cost', 'created_at', 'updated_at', 'delivered_at')
    inlines = [OrderItemInline]


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'amount', 'date', 'recorded_by', 'created_at')
    list_filter = ('category', 'date')
    search_fields = ('title', 'notes')
