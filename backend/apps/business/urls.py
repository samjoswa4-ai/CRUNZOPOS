from django.urls import path
from .views import (
    MenuItemListCreateView,
    MenuItemDetailView,
    OrderListCreateView,
    OrderDetailView,
    OrderStatusUpdateView,
    ExpenseListCreateView,
    ExpenseDetailView,
    DailyReportView,
    SummaryReportView,
    DailyClosingPreviewView,
    DailyClosingListCreateView,
)

app_name = 'business'

urlpatterns = [
    # Menu Items
    path('menu-items/', MenuItemListCreateView.as_view(), name='menu_item_list_create'),
    path('menu-items/<int:pk>/', MenuItemDetailView.as_view(), name='menu_item_detail'),

    # Orders
    path('orders/', OrderListCreateView.as_view(), name='order_list_create'),
    path('orders/<int:pk>/', OrderDetailView.as_view(), name='order_detail'),
    path('orders/<int:pk>/status/', OrderStatusUpdateView.as_view(), name='order_status_update'),

    # Expenses
    path('expenses/', ExpenseListCreateView.as_view(), name='expense_list_create'),
    path('expenses/<int:pk>/', ExpenseDetailView.as_view(), name='expense_detail'),

    # Financial Reports (Admin Only)
    path('reports/daily/', DailyReportView.as_view(), name='report_daily'),
    path('reports/summary/', SummaryReportView.as_view(), name='report_summary'),

    # Daily Closing & Cash/UPI Tracking (Admin Only)
    path('closings/summary/', DailyClosingPreviewView.as_view(), name='daily_closing_summary'),
    path('closings/', DailyClosingListCreateView.as_view(), name='daily_closing_list_create'),
]
