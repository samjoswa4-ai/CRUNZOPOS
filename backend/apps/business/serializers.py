from rest_framework import serializers
from django.db import transaction
from django.utils import timezone
from decimal import Decimal
import uuid

from .models import MenuItem, Order, OrderItem, Expense


class MenuItemSerializer(serializers.ModelSerializer):
    """
    Serializer for managing shop food & beverage items and recipes.
    """
    unit_profit = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    class Meta:
        model = MenuItem
        fields = (
            'id',
            'name',
            'category',
            'selling_price',
            'cost_price',
            'is_available',
            'unit_profit',
            'created_at',
            'updated_at',
        )

    def validate_selling_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Selling price cannot be negative.")
        return value

    def validate_cost_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Cost price cannot be negative.")
        return value


class OrderItemSerializer(serializers.ModelSerializer):
    """
    Read-only detailed representation of order line items with historical snapshot values.
    """
    menu_item_name = serializers.CharField(source='menu_item.name', read_only=True)

    class Meta:
        model = OrderItem
        fields = (
            'id',
            'menu_item',
            'menu_item_name',
            'quantity',
            'unit_price',
            'unit_cost',
            'subtotal_price',
            'subtotal_cost',
        )
        read_only_fields = fields


class OrderItemInputSerializer(serializers.Serializer):
    """
    Input serializer for each item when placing a manual order.
    """
    menu_item_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, default=1)


class OrderCreateSerializer(serializers.Serializer):
    """
    Serializer for manual order creation by shop staff.
    Guarantees atomic creation, historical price snapshotting,
    and authoritative server-side calculation of totals.
    """
    items = OrderItemInputSerializer(many=True, allow_empty=False)
    notes = serializers.CharField(required=False, allow_blank=True, default='')
    discount = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        default=Decimal('0.00'),
        min_value=Decimal('0.00')
    )

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("An order must contain at least one item.")
        return items

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data['items']
        notes = validated_data.get('notes', '')
        discount = validated_data.get('discount', Decimal('0.00'))
        request = self.context.get('request')
        user = request.user if request and request.user.is_authenticated else None

        # Fetch all requested MenuItem objects in one query
        item_ids = [item['menu_item_id'] for item in items_data]
        menu_items_map = {item.id: item for item in MenuItem.objects.filter(id__in=item_ids)}

        # Validate existence and availability
        order_items_to_create = []
        running_subtotal = Decimal('0.00')
        running_cost = Decimal('0.00')

        for item_entry in items_data:
            item_id = item_entry['menu_item_id']
            qty = item_entry['quantity']

            menu_item = menu_items_map.get(item_id)
            if not menu_item:
                raise serializers.ValidationError(
                    {"items": f"Menu item with ID {item_id} does not exist."}
                )
            if not menu_item.is_available:
                raise serializers.ValidationError(
                    {"items": f"'{menu_item.name}' is currently marked out of stock."}
                )

            # Freeze current price and cost as immutable snapshots
            unit_price = menu_item.selling_price
            unit_cost = menu_item.cost_price
            line_price = unit_price * qty
            line_cost = unit_cost * qty

            running_subtotal += line_price
            running_cost += line_cost

            order_items_to_create.append({
                'menu_item': menu_item,
                'quantity': qty,
                'unit_price': unit_price,
                'unit_cost': unit_cost,
                'subtotal_price': line_price,
                'subtotal_cost': line_cost,
            })

        # Calculate final total charged (cannot be negative)
        final_total = max(Decimal('0.00'), running_subtotal - discount)

        # Generate unique human-readable order number: CRZ-YYYYMMDD-XXXX
        today_str = timezone.now().strftime('%Y%m%d')
        unique_suffix = uuid.uuid4().hex[:4].upper()
        order_number = f"CRZ-{today_str}-{unique_suffix}"

        # Create the Order
        order = Order.objects.create(
            order_number=order_number,
            created_by=user,
            status=Order.Status.PENDING,
            notes=notes,
            subtotal=running_subtotal,
            discount=discount,
            total_amount=final_total,
            total_cost=running_cost
        )

        # Bulk create line items linked to this order
        OrderItem.objects.bulk_create([
            OrderItem(
                order=order,
                menu_item=entry['menu_item'],
                quantity=entry['quantity'],
                unit_price=entry['unit_price'],
                unit_cost=entry['unit_cost'],
                subtotal_price=entry['subtotal_price'],
                subtotal_cost=entry['subtotal_cost']
            )
            for entry in order_items_to_create
        ])

        return order


class OrderDetailSerializer(serializers.ModelSerializer):
    """
    Detailed serializer for listing and retrieving orders.
    """
    items = OrderItemSerializer(many=True, read_only=True)
    created_by_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    gross_profit = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Order
        fields = (
            'id',
            'order_number',
            'created_by',
            'created_by_name',
            'status',
            'status_display',
            'notes',
            'subtotal',
            'discount',
            'total_amount',
            'total_cost',
            'gross_profit',
            'items',
            'created_at',
            'updated_at',
            'delivered_at',
        )
        read_only_fields = fields

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.full_name or obj.created_by.email
        return "Unknown"


class OrderStatusUpdateSerializer(serializers.ModelSerializer):
    """
    Handles status transitions: PENDING -> DELIVERED or CANCELLED.
    Enforces that already DELIVERED or CANCELLED orders cannot be modified.
    """
    status = serializers.ChoiceField(choices=Order.Status.choices)

    class Meta:
        model = Order
        fields = ('status',)

    def validate(self, attrs):
        new_status = attrs.get('status')
        current_status = self.instance.status

        if current_status in [Order.Status.DELIVERED, Order.Status.CANCELLED]:
            raise serializers.ValidationError(
                f"Order is already {current_status}. Its status cannot be changed."
            )

        if new_status == current_status:
            raise serializers.ValidationError(f"Order is already in {current_status} status.")

        return attrs

    def update(self, instance, validated_data):
        new_status = validated_data['status']
        instance.status = new_status
        if new_status == Order.Status.DELIVERED:
            instance.delivered_at = timezone.now()
        instance.save()
        return instance


class ExpenseSerializer(serializers.ModelSerializer):
    """
    Serializer for shop operational expense logging.
    """
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    recorded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Expense
        fields = (
            'id',
            'title',
            'category',
            'category_display',
            'amount',
            'date',
            'notes',
            'recorded_by',
            'recorded_by_name',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'recorded_by', 'recorded_by_name')

    def get_recorded_by_name(self, obj):
        if obj.recorded_by:
            return obj.recorded_by.full_name or obj.recorded_by.email
        return "Unknown"

    def validate_amount(self, value):
        if value <= Decimal('0.00'):
            raise serializers.ValidationError("Expense amount must be greater than zero.")
        return value

    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['recorded_by'] = request.user
        return super().create(validated_data)
