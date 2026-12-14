from rest_framework import generics, status, views, permissions
from rest_framework.response import Response
from django.db.models import Sum, Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from datetime import datetime, date
from decimal import Decimal

from .models import MenuItem, Order, OrderItem, Expense, DailyClosing
from .serializers import (
    MenuItemSerializer,
    OrderCreateSerializer,
    OrderDetailSerializer,
    OrderStatusUpdateSerializer,
    ExpenseSerializer,
    DailyClosingSerializer,
    DailyClosingCreateSerializer,
    compute_daily_closing_metrics,
)
from .permissions import IsAdminRole, IsAdminOrReadOnly


class MenuItemListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/menu-items/      -> List available menu items (Staff & Admin).
    POST /api/menu-items/      -> Add a new menu item (Admin only).
    """
    serializer_class = MenuItemSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = MenuItem.objects.all()
        # By default, only show available items unless all=true is specified
        show_all = self.request.query_params.get('all', 'false').lower() in ('true', '1')
        if not show_all:
            queryset = queryset.filter(is_available=True)

        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category__iexact=category)

        return queryset


class MenuItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/menu-items/<id>/ -> Retrieve menu item details.
    PUT    /api/menu-items/<id>/ -> Full update of menu item (Admin only).
    PATCH  /api/menu-items/<id>/ -> Partial update (e.g. toggle availability, price) (Admin only).
    DELETE /api/menu-items/<id>/ -> Delete menu item (Admin only).
    """
    queryset = MenuItem.objects.all()
    serializer_class = MenuItemSerializer
    permission_classes = [IsAdminOrReadOnly]


class OrderListCreateView(views.APIView):
    """
    GET  /api/orders/  -> List orders (filtered by status, date, or created_by).
    POST /api/orders/  -> Place a manual order at the counter.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        queryset = Order.objects.prefetch_related('items__menu_item').select_related('created_by')

        status_param = request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status=status_param.upper())

        date_param = request.query_params.get('date')
        if date_param:
            try:
                parsed_date = datetime.strptime(date_param, '%Y-%m-%d').date()
                queryset = queryset.filter(created_at__date=parsed_date)
            except ValueError:
                return Response(
                    {"error": "Invalid date format. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        serializer = OrderDetailSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        create_serializer = OrderCreateSerializer(data=request.data, context={'request': request})
        create_serializer.is_valid(raise_exception=True)
        order = create_serializer.save()

        # Return full detailed representation
        response_serializer = OrderDetailSerializer(order)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)


class OrderDetailView(generics.RetrieveAPIView):
    """
    GET /api/orders/<id>/ -> Retrieve single order with item breakdown.
    """
    queryset = Order.objects.prefetch_related('items__menu_item').select_related('created_by')
    serializer_class = OrderDetailSerializer
    permission_classes = [permissions.IsAuthenticated]


class OrderStatusUpdateView(generics.UpdateAPIView):
    """
    PATCH /api/orders/<id>/status/ -> Update status: PENDING -> DELIVERED or CANCELLED.
    """
    queryset = Order.objects.all()
    serializer_class = OrderStatusUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['patch']

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', True)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        # Return updated full order detail
        full_serializer = OrderDetailSerializer(instance)
        return Response(full_serializer.data, status=status.HTTP_200_OK)


class ExpenseListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/expenses/ -> List expenses with optional date/category filtering.
    POST /api/expenses/ -> Log a new shop operational expense.
    """
    serializer_class = ExpenseSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Expense.objects.select_related('recorded_by')

        date_param = self.request.query_params.get('date')
        if date_param:
            try:
                parsed_date = datetime.strptime(date_param, '%Y-%m-%d').date()
                queryset = queryset.filter(date=parsed_date)
            except ValueError:
                pass

        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category=category.upper())

        return queryset


class ExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/expenses/<id>/ -> Retrieve expense detail.
    PUT    /api/expenses/<id>/ -> Update expense (Admin only).
    PATCH  /api/expenses/<id>/ -> Partial update (Admin only).
    DELETE /api/expenses/<id>/ -> Delete expense (Admin only).
    """
    queryset = Expense.objects.all()
    serializer_class = ExpenseSerializer
    permission_classes = [IsAdminOrReadOnly]


class DailyReportView(views.APIView):
    """
    GET /api/reports/daily/?date=YYYY-MM-DD
    Generates single-day financial breakdown:
    - Gross Sales & Total COGS (STRICTLY DELIVERED orders)
    - Gross Profit
    - Operational Expenses
    - Net Profit
    - Operational Order Counts (Delivered vs Pending vs Cancelled)
    Restricted to ADMIN role.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        date_param = request.query_params.get('date')
        if date_param:
            try:
                target_date = datetime.strptime(date_param, '%Y-%m-%d').date()
            except ValueError:
                return Response(
                    {"error": "Invalid date format. Expected YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            target_date = timezone.now().date()

        # Fetch orders for the target date
        day_orders = Order.objects.filter(created_at__date=target_date)

        # Operational status counts
        order_counts = day_orders.aggregate(
            delivered=Count('id', filter=Q(status=Order.Status.DELIVERED)),
            pending=Count('id', filter=Q(status=Order.Status.PENDING)),
            cancelled=Count('id', filter=Q(status=Order.Status.CANCELLED)),
            total=Count('id')
        )

        # Financial aggregation: STRICTLY filter on DELIVERED orders
        # Pending and Cancelled orders are excluded from revenue & profit calculations
        delivered_aggregates = day_orders.filter(status=Order.Status.DELIVERED).aggregate(
            gross_sales=Sum('total_amount'),
            total_cogs=Sum('total_cost'),
        )

        gross_sales = delivered_aggregates['gross_sales'] or Decimal('0.00')
        total_cogs = delivered_aggregates['total_cogs'] or Decimal('0.00')
        gross_profit = gross_sales - total_cogs

        # Total expenses for the day
        expense_aggregates = Expense.objects.filter(date=target_date).aggregate(
            total_expenses=Sum('amount')
        )
        total_expenses = expense_aggregates['total_expenses'] or Decimal('0.00')

        # Net Profit = Gross Profit - Operating Expenses
        net_profit = gross_profit - total_expenses

        # Margins
        gross_margin_pct = round((gross_profit / gross_sales * 100), 2) if gross_sales > 0 else Decimal('0.00')
        net_margin_pct = round((net_profit / gross_sales * 100), 2) if gross_sales > 0 else Decimal('0.00')

        return Response({
            "date": target_date.strftime('%Y-%m-%d'),
            "financials": {
                "gross_sales": f"{gross_sales:.2f}",
                "cost_of_goods_sold": f"{total_cogs:.2f}",
                "gross_profit": f"{gross_profit:.2f}",
                "gross_margin_percentage": f"{gross_margin_pct:.2f}%",
                "total_expenses": f"{total_expenses:.2f}",
                "net_profit": f"{net_profit:.2f}",
                "net_margin_percentage": f"{net_margin_pct:.2f}%",
            },
            "order_metrics": {
                "delivered_orders": order_counts['delivered'],
                "pending_orders": order_counts['pending'],
                "cancelled_orders": order_counts['cancelled'],
                "total_orders_placed": order_counts['total'],
            }
        }, status=status.HTTP_200_OK)


class SummaryReportView(views.APIView):
    """
    GET /api/reports/summary/?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
    Generates multi-day financial breakdown with daily aggregates.
    Restricted to ADMIN role.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        start_date_str = request.query_params.get('start_date')
        end_date_str = request.query_params.get('end_date')

        if not start_date_str or not end_date_str:
            return Response(
                {"error": "Both start_date and end_date query parameters are required (YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
            end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response(
                {"error": "Invalid date format. Expected YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if start_date > end_date:
            return Response(
                {"error": "start_date cannot be after end_date."},
                status=status.HTTP_400_BAD_REQUEST
            )

        range_orders = Order.objects.filter(created_at__date__gte=start_date, created_at__date__lte=end_date)
        range_expenses = Expense.objects.filter(date__gte=start_date, date__lte=end_date)

        # Delivered order totals
        delivered_summary = range_orders.filter(status=Order.Status.DELIVERED).aggregate(
            total_sales=Sum('total_amount'),
            total_cogs=Sum('total_cost'),
            count=Count('id')
        )
        total_sales = delivered_summary['total_sales'] or Decimal('0.00')
        total_cogs = delivered_summary['total_cogs'] or Decimal('0.00')
        gross_profit = total_sales - total_cogs

        # Status counts
        total_pending = range_orders.filter(status=Order.Status.PENDING).count()
        total_cancelled = range_orders.filter(status=Order.Status.CANCELLED).count()

        # Expenses
        total_expenses = range_expenses.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        net_profit = gross_profit - total_expenses

        gross_margin_pct = round((gross_profit / total_sales * 100), 2) if total_sales > 0 else Decimal('0.00')
        net_margin_pct = round((net_profit / total_sales * 100), 2) if total_sales > 0 else Decimal('0.00')

        # Daily timeline breakdown
        daily_sales = range_orders.filter(status=Order.Status.DELIVERED).annotate(
            order_day=TruncDate('created_at')
        ).values('order_day').annotate(
            sales=Sum('total_amount'),
            cogs=Sum('total_cost'),
            delivered_count=Count('id')
        ).order_by('order_day')

        daily_exp = range_expenses.values('date').annotate(
            expenses=Sum('amount')
        ).order_by('date')

        daily_map = {}
        for entry in daily_sales:
            d_str = entry['order_day'].strftime('%Y-%m-%d')
            s = entry['sales'] or Decimal('0.00')
            c = entry['cogs'] or Decimal('0.00')
            daily_map[d_str] = {
                'date': d_str,
                'sales': f"{s:.2f}",
                'cogs': f"{c:.2f}",
                'gross_profit': f"{(s - c):.2f}",
                'expenses': "0.00",
                'net_profit': f"{(s - c):.2f}",
                'delivered_orders': entry['delivered_count'],
            }

        for exp in daily_exp:
            d_str = exp['date'].strftime('%Y-%m-%d')
            e_amt = exp['expenses'] or Decimal('0.00')
            if d_str in daily_map:
                s = Decimal(daily_map[d_str]['sales'])
                c = Decimal(daily_map[d_str]['cogs'])
                gp = s - c
                np = gp - e_amt
                daily_map[d_str]['expenses'] = f"{e_amt:.2f}"
                daily_map[d_str]['net_profit'] = f"{np:.2f}"
            else:
                daily_map[d_str] = {
                    'date': d_str,
                    'sales': "0.00",
                    'cogs': "0.00",
                    'gross_profit': "0.00",
                    'expenses': f"{e_amt:.2f}",
                    'net_profit': f"{-e_amt:.2f}",
                    'delivered_orders': 0,
                }

        return Response({
            "start_date": start_date_str,
            "end_date": end_date_str,
            "summary": {
                "total_sales": f"{total_sales:.2f}",
                "total_cogs": f"{total_cogs:.2f}",
                "gross_profit": f"{gross_profit:.2f}",
                "gross_margin_percentage": f"{gross_margin_pct:.2f}%",
                "total_expenses": f"{total_expenses:.2f}",
                "net_profit": f"{net_profit:.2f}",
                "net_margin_percentage": f"{net_margin_pct:.2f}%",
                "delivered_orders": delivered_summary['count'],
                "pending_orders": total_pending,
                "cancelled_orders": total_cancelled,
            },
            "timeline": sorted(daily_map.values(), key=lambda x: x['date'])
        }, status=status.HTTP_200_OK)


class DailyClosingPreviewView(views.APIView):
    """
    GET /api/closings/summary/?date=YYYY-MM-DD
    Returns live delivered sales, Cash/UPI breakdown, expenses, net profit,
    suggested opening cash (from prior confirmed closing), and closing status.
    Restricted to ADMIN role.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        date_param = request.query_params.get('date')
        if date_param:
            try:
                target_date = datetime.strptime(date_param, '%Y-%m-%d').date()
            except ValueError:
                return Response(
                    {"error": "Invalid date format. Expected YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            target_date = timezone.now().date()

        existing_closing = DailyClosing.objects.select_related('closed_by').filter(
            business_date=target_date
        ).first()

        prior_closing = DailyClosing.objects.filter(
            business_date__lt=target_date
        ).order_by('-business_date').first()
        suggested_opening_cash = (
            prior_closing.actual_cash_counted if prior_closing else Decimal('0.00')
        )

        opening_cash_param = request.query_params.get('opening_cash')
        if opening_cash_param is not None and opening_cash_param != '':
            try:
                opening_cash_val = Decimal(opening_cash_param)
                if opening_cash_val < Decimal('0.00'):
                    raise ValueError()
            except Exception:
                return Response(
                    {"error": "opening_cash must be a valid non-negative decimal."},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            opening_cash_val = suggested_opening_cash

        metrics = compute_daily_closing_metrics(target_date)
        expected_closing_cash = opening_cash_val + metrics['cash_sales'] - metrics['cash_expenses']

        return Response({
            "business_date": target_date.strftime('%Y-%m-%d'),
            "is_closed": existing_closing is not None,
            "closing_record": DailyClosingSerializer(existing_closing).data if existing_closing else None,
            "suggested_opening_cash": f"{suggested_opening_cash:.2f}",
            "live_metrics": {
                "total_orders_delivered": metrics['total_orders_delivered'],
                "pending_orders": metrics['pending_orders'],
                "cancelled_orders": metrics['cancelled_orders'],
                "cash_orders_count": metrics['cash_orders_count'],
                "upi_orders_count": metrics['upi_orders_count'],
                "unspecified_orders_count": metrics['unspecified_orders_count'],
                "total_sales": f"{metrics['total_sales']:.2f}",
                "total_cogs": f"{metrics['total_cogs']:.2f}",
                "gross_profit": f"{metrics['gross_profit']:.2f}",
                "cash_sales": f"{metrics['cash_sales']:.2f}",
                "upi_sales": f"{metrics['upi_sales']:.2f}",
                "unspecified_sales": f"{metrics['unspecified_sales']:.2f}",
                "total_expenses": f"{metrics['total_expenses']:.2f}",
                "cash_expenses": f"{metrics['cash_expenses']:.2f}",
                "upi_expenses": f"{metrics['upi_expenses']:.2f}",
                "unspecified_expenses": f"{metrics['unspecified_expenses']:.2f}",
                "expected_closing_cash": f"{expected_closing_cash:.2f}",
                "net_profit": f"{metrics['net_profit']:.2f}",
            }
        }, status=status.HTTP_200_OK)


class DailyClosingListCreateView(views.APIView):
    """
    GET  /api/closings/ -> List all confirmed Daily Closing records.
    POST /api/closings/ -> Validate, calculate server-side, and confirm a new Daily Closing.
    Restricted to ADMIN role.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        closings = DailyClosing.objects.select_related('closed_by').all()
        serializer = DailyClosingSerializer(closings, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        create_serializer = DailyClosingCreateSerializer(
            data=request.data,
            context={'request': request}
        )
        create_serializer.is_valid(raise_exception=True)
        closing = create_serializer.save()
        return Response(DailyClosingSerializer(closing).data, status=status.HTTP_201_CREATED)

