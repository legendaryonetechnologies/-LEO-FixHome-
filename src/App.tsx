import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersAppliancesPage } from './pages/CustomersAppliancesPage';
import { CustomerApplianceDetailPage } from './pages/CustomerApplianceDetailPage';
import { ServiceTicketsPage } from './pages/ServiceTicketsPage';
import { TicketDetailPage } from './pages/TicketDetailPage';
import { VisitEstimatesPage } from './pages/VisitEstimatesPage';
import { EstimateDetailPage } from './pages/EstimateDetailPage';
import { PartsInventoryPage } from './pages/PartsInventoryPage';
import { PartDetailPage } from './pages/PartDetailPage';
import { TechniciansVisitsPage } from './pages/TechniciansVisitsPage';
import { TechnicianDetailPage } from './pages/TechnicianDetailPage';
import { BillingWarrantyPage } from './pages/BillingWarrantyPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/customers" element={<CustomersAppliancesPage />} />
          <Route path="/customers/:id" element={<CustomerApplianceDetailPage />} />
          <Route path="/tickets" element={<ServiceTicketsPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
          <Route path="/estimates" element={<VisitEstimatesPage />} />
          <Route path="/estimates/:id" element={<EstimateDetailPage />} />
          <Route path="/inventory" element={<PartsInventoryPage />} />
          <Route path="/inventory/:id" element={<PartDetailPage />} />
          <Route path="/technicians" element={<TechniciansVisitsPage />} />
          <Route path="/technicians/:id" element={<TechnicianDetailPage />} />
          <Route path="/billing" element={<BillingWarrantyPage />} />
          <Route path="/billing/:id" element={<InvoiceDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
