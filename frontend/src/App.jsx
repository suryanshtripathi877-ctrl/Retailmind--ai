import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute, RequireBusiness } from "./components/RouteGuards";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Inventory from "./pages/Inventory";
import Import from "./pages/Import";
import Stores from "./pages/Stores";
import Team from "./pages/Team";
import Forecast from "./pages/Forecast";
import InventoryIntelligence from "./pages/InventoryIntelligence";
import Anomalies from "./pages/Anomalies";
import Diagnosis from "./pages/Diagnosis";
import GrowthAdvisor from "./pages/GrowthAdvisor";
import Copilot from "./pages/Copilot";
import Reports from "./pages/Reports";
import Integrations from "./pages/Integrations";
import CustomerLogin from "./pages/CustomerLogin";
import Shop from "./pages/Shop";
import Reviews from "./pages/Reviews";
import Orders from "./pages/Orders";
import Reorder from "./pages/Reorder";
import Account from "./pages/Account";

function withBusiness(element) {
  return (
    <ProtectedRoute>
      <RequireBusiness>{element}</RequireBusiness>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/shop/:businessId/login" element={<CustomerLogin />} />
      <Route path="/shop/:businessId" element={<Shop />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <Onboarding />
          </ProtectedRoute>
        }
      />

      <Route path="/dashboard" element={withBusiness(<Dashboard />)} />
      <Route path="/products" element={withBusiness(<Products />)} />
      <Route path="/sales" element={withBusiness(<Sales />)} />
      <Route path="/inventory" element={withBusiness(<Inventory />)} />
      <Route path="/import" element={withBusiness(<Import />)} />
      <Route path="/stores" element={withBusiness(<Stores />)} />
      <Route path="/team" element={withBusiness(<Team />)} />
      <Route path="/reports" element={withBusiness(<Reports />)} />
      <Route path="/integrations" element={withBusiness(<Integrations />)} />
      <Route path="/reviews" element={withBusiness(<Reviews />)} />
      <Route path="/orders" element={withBusiness(<Orders />)} />
      <Route path="/reorder" element={withBusiness(<Reorder />)} />
      <Route path="/account" element={withBusiness(<Account />)} />

      <Route path="/ai/forecast" element={withBusiness(<Forecast />)} />
      <Route path="/ai/inventory-intelligence" element={withBusiness(<InventoryIntelligence />)} />
      <Route path="/ai/anomalies" element={withBusiness(<Anomalies />)} />
      <Route path="/ai/diagnosis" element={withBusiness(<Diagnosis />)} />
      <Route path="/ai/growth-advisor" element={withBusiness(<GrowthAdvisor />)} />
      <Route path="/ai/copilot" element={withBusiness(<Copilot />)} />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
