import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Properties from "./pages/Properties";
import PropertyDetail from "./pages/PropertyDetail";
import Clients from "./pages/Clients";
import ClientDetail from "./pages/ClientDetail";
import Deals from "./pages/Deals";
import Tasks from "./pages/Tasks";
import Leases from "./pages/Leases";
import LeaseDetail from "./pages/LeaseDetail";
import Utilities from "./pages/Utilities";
import MapView from "./pages/MapView";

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
          <Route path="/map" element={<MapView />} />
          <Route path="/leases" element={<Leases />} />
          <Route path="/leases/:id" element={<LeaseDetail />} />
          <Route path="/utilities" element={<Utilities />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/tasks" element={<Tasks />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
