import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../utils/leafletIcons";
import { api } from "../api/client";
import { PropertyMapPoint } from "../types";
import { useLanguage } from "../context/LanguageContext";
import { formatCurrency } from "../utils/format";

const STATUS_COLOR: Record<string, string> = {
  AVAILABLE: "#059669",
  PENDING: "#d97706",
  SOLD: "#64748b",
  RENTED: "#0284c7",
  OFF_MARKET: "#e11d48",
};

export default function MapView() {
  const { t, tEnum, lang } = useLanguage();
  const navigate = useNavigate();
  const [points, setPoints] = useState<PropertyMapPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    api.get<PropertyMapPoint[]>("/properties/map").then((res) => {
      setPoints(res.data);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView([50.4501, 30.5234], 12);
    mapRef.current = map;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || points.length === 0) return;

    layer.clearLayers();
    const bounds: [number, number][] = [];

    points.forEach((p) => {
      const color = STATUS_COLOR[p.status] || "#2563eb";
      const marker = L.circleMarker([p.latitude, p.longitude], {
        radius: 9,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.9,
      });

      const popupHtml = document.createElement("div");
      popupHtml.className = "text-sm";
      popupHtml.innerHTML = `
        <p class="font-semibold text-slate-800">${p.title}</p>
        <p class="text-xs text-slate-500">${p.referenceCode ?? ""} · ${p.address}, ${p.city}</p>
        <p class="mt-1 font-medium text-brand-700">${formatCurrency(p.price, lang)}${p.listingType === "RENT" ? t("properties.perMonth") : ""}</p>
      `;
      const link = document.createElement("button");
      link.textContent = t("map.viewDetails");
      link.className = "mt-2 text-xs font-medium text-brand-600 hover:underline";
      link.onclick = () => navigate(`/properties/${p.id}`);
      popupHtml.appendChild(link);

      marker.bindPopup(popupHtml);
      marker.addTo(layer);
      bounds.push([p.latitude, p.longitude]);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, lang]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-800">{t("map.title")}</h1>
        <p className="text-sm text-slate-400">{t("map.subtitle")}</p>
      </div>

      <div className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-100">
        {loading && <p className="p-4 text-sm text-slate-400">{t("map.loading")}</p>}
        <div ref={containerRef} className="h-[calc(100vh-260px)] min-h-[420px] w-full rounded-lg" />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
        {Object.entries(STATUS_COLOR).map(([status, color]) => (
          <span key={status} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            {tEnum(status)}
          </span>
        ))}
        <span className="text-slate-400">
          {points.length} {t("nav.properties").toLowerCase()} · {t("map.noCoordinates")}
        </span>
      </div>
    </div>
  );
}
