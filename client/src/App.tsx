import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Properties from "./pages/Properties";
import PropertyDetail from "./pages/PropertyDetail";
import Buildings from "./pages/Buildings";
import BuildingDetail from "./pages/BuildingDetail";
import Clients from "./pages/Clients";
import ClientDetail from "./pages/ClientDetail";
import Deals from "./pages/Deals";
import Tasks from "./pages/Tasks";
import Leases from "./pages/Leases";
import LeaseDetail from "./pages/LeaseDetail";
import Utilities from "./pages/Utilities";
import MapView from "./pages/MapView";
import Providers from "./pages/Providers";
import SettingsPage from "./pages/Settings";
import Team from "./pages/Team";
import Templates from "./pages/Templates";
import Companies from "./pages/Companies";
import Statistics from "./pages/Statistics";
import ClientPortfolio from "./pages/ClientPortfolio";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/:id" element={<PropertyDetail />} />
          <Route path="/buildings" element={<Buildings />} />
          <Route path="/buildings/:id" element={<BuildingDetail />} />
          <Route path="/map" element={<MapView />} />
          <Route path="/leases" element={<Leases />} />
          <Route path="/leases/:id" element={<LeaseDetail />} />
          <Route path="/utilities" element={<Utilities />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/clients/:id/portfolio" element={<ClientPortfolio />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/providers" element={<Providers />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/team" element={<Team />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/companies" element={<Companies />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
