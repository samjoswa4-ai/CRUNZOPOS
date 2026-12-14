from django.http import HttpResponse
from rest_framework import views, status, permissions
from rest_framework.response import Response

from apps.business.permissions import IsAdminRole
from apps.integrations.models import SyncLog
from apps.integrations.serializers import SyncLogSerializer
from apps.integrations.services import GoogleSheetsService


class GoogleSheetsStatusView(views.APIView):
    """
    GET /api/integrations/sheets/status/
    Returns Google Sheets connection configuration and recent synchronization logs.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        service = GoogleSheetsService()
        logs = SyncLog.objects.all()[:15]
        serializer = SyncLogSerializer(logs, many=True)

        return Response({
            "is_configured": service.is_configured(),
            "provider": service.get_active_provider(),
            "has_service_account": service.has_service_account(),
            "has_apps_script": service.has_apps_script(),
            "spreadsheet_id": service.sheet_id or None,
            "mode": "live" if service.is_configured() else "simulation",
            "recent_syncs": serializer.data
        }, status=status.HTTP_200_OK)


class GoogleSheetsSyncSalesView(views.APIView):
    """
    POST /api/integrations/sheets/sync/sales/
    Triggers export of delivered sales timeline & P&L to Google Sheets.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def post(self, request):
        service = GoogleSheetsService()
        result = service.sync_sales(user=request.user)
        return Response(result, status=status.HTTP_200_OK if result.get('status') != 'error' else status.HTTP_500_INTERNAL_SERVER_ERROR)


class GoogleSheetsSyncExpensesView(views.APIView):
    """
    POST /api/integrations/sheets/sync/expenses/
    Triggers export of expense ledger to Google Sheets.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def post(self, request):
        service = GoogleSheetsService()
        result = service.sync_expenses(user=request.user)
        return Response(result, status=status.HTTP_200_OK if result.get('status') != 'error' else status.HTTP_500_INTERNAL_SERVER_ERROR)


class GoogleSheetsSyncMenuView(views.APIView):
    """
    POST /api/integrations/sheets/sync/menu/
    Triggers export of Menu catalog to Google Sheets or Apps Script.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def post(self, request):
        service = GoogleSheetsService()
        result = service.sync_menu(user=request.user)
        return Response(result, status=status.HTTP_200_OK if result.get('status') != 'error' else status.HTTP_500_INTERNAL_SERVER_ERROR)


class GoogleSheetsSyncAllView(views.APIView):
    """
    POST /api/integrations/sheets/sync/all/
    Triggers complete export of Sales, Expenses, and Menu catalog to Google Sheets.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def post(self, request):
        service = GoogleSheetsService()
        result = service.sync_all(user=request.user)
        return Response(result, status=status.HTTP_200_OK if result.get('status') != 'error' else status.HTTP_500_INTERNAL_SERVER_ERROR)


class AppsScriptPingView(views.APIView):
    """
    POST /api/integrations/sheets/test-connection/
    Performs a non-destructive diagnostic to verify cloud integration connectivity.
    Restricted to ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def post(self, request):
        service = GoogleSheetsService()
        provider = service.get_active_provider()

        if provider == "service_account":
            return Response({
                "success": True,
                "provider": "service_account",
                "message": "Google Service Account is configured and active.",
                "spreadsheet_id": service.sheet_id
            }, status=status.HTTP_200_OK)
        elif service.has_apps_script():
            diag = service.test_apps_script_connection()
            status_code = status.HTTP_200_OK if diag.get('success') else status.HTTP_400_BAD_REQUEST
            return Response({
                "provider": "apps_script",
                **diag
            }, status=status_code)
        else:
            return Response({
                "success": False,
                "provider": "simulation",
                "error": "No cloud provider configured. Set GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_SECRET (or Google Service Account credentials) in environment variables."
            }, status=status.HTTP_400_BAD_REQUEST)



class DirectCSVExportView(views.APIView):
    """
    GET /api/integrations/export/csv/?type=(sales|expenses|menu)
    Generates and streams an on-demand CSV backup file for immediate browser download.
    Restricted to authenticated ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        export_type = request.query_params.get('type', 'sales').lower()
        if export_type not in ('sales', 'expenses', 'menu'):
            return Response(
                {"error": "Invalid export type. Expected 'sales', 'expenses', or 'menu'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            service = GoogleSheetsService()
            csv_content, filename = service.generate_csv(export_type)

            response = HttpResponse(csv_content, content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            return Response(
                {"error": f"Failed generating CSV export: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class DirectExcelExportView(views.APIView):
    """
    GET /api/integrations/export/excel/?type=(sales|expenses|menu)&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
    Generates and streams a professional Excel (.xlsx) workbook for immediate browser download.
    Restricted to authenticated ADMIN users.
    """
    permission_classes = [IsAdminRole]

    def get(self, request):
        export_type = request.query_params.get('type', 'sales').lower()
        if export_type not in ('sales', 'expenses', 'menu'):
            return Response(
                {"error": "Invalid export type. Expected 'sales', 'expenses', or 'menu'."},
                status=status.HTTP_400_BAD_REQUEST
            )

        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        try:
            service = GoogleSheetsService()
            excel_bytes, filename = service.generate_excel(export_type, start_date=start_date, end_date=end_date)

            response = HttpResponse(
                excel_bytes,
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            return Response(
                {"error": f"Failed generating Excel export: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

