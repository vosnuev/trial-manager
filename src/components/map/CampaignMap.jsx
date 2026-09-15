import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Route, RotateCcw, GripVertical } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Leaflet 아이콘 fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const CATEGORY_ICONS = {
  '음식': { color: '#ef4444', emoji: '🍽️' },
  '카페': { color: '#f59e0b', emoji: '☕' },
  '여가': { color: '#22c55e', emoji: '🎯' },
  '뷰티': { color: '#ec4899', emoji: '💄' },
};

const createCustomIcon = (category) => {
  const cat = CATEGORY_ICONS[category] || { color: '#6b7280', emoji: '📍' };
  return L.divIcon({
    html: `
      <div style="
        background: ${cat.color};
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      ">
        <span style="transform: rotate(45deg); font-size: 14px;">${cat.emoji}</span>
      </div>
    `,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

function MapBounds({ positions }) {
  const map = useMap();
  
  useEffect(() => {
    if (positions.length > 0) {
      const bounds = L.latLngBounds(positions);
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [positions, map]);
  
  return null;
}

export default function CampaignMap({ campaigns, onRouteChange }) {
  const [routeOrder, setRouteOrder] = useState([]);
  const [showRoute, setShowRoute] = useState(false);

  const campaignsWithCoords = campaigns.filter(c => c.latitude && c.longitude);

  useEffect(() => {
    setRouteOrder(campaignsWithCoords.map(c => c.id));
  }, [campaigns]);

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(routeOrder);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setRouteOrder(items);
    if (onRouteChange) {
      onRouteChange(items.map(id => campaignsWithCoords.find(c => c.id === id)));
    }
  };

  const routePositions = routeOrder
    .map(id => campaignsWithCoords.find(c => c.id === id))
    .filter(c => c)
    .map(c => [c.latitude, c.longitude]);

  const orderedCampaigns = routeOrder
    .map(id => campaignsWithCoords.find(c => c.id === id))
    .filter(c => c);

  const defaultCenter = campaignsWithCoords.length > 0
    ? [campaignsWithCoords[0].latitude, campaignsWithCoords[0].longitude]
    : [37.5665, 126.9780];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <Card className="overflow-hidden shadow-lg border-0">
          <CardHeader className="bg-gradient-to-r from-orange-50 to-white p-4 border-b">
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5 text-orange-500" />
                체험단 지도
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  variant={showRoute ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowRoute(!showRoute)}
                  className={showRoute ? "bg-orange-500 hover:bg-orange-600" : ""}
                >
                  <Route className="w-4 h-4 mr-1" />
                  동선 보기
                </Button>
              </div>
            </div>
          </CardHeader>
          <div style={{ paddingBottom: '100%', position: 'relative' }}>
            <MapContainer
              center={defaultCenter}
              zoom={13}
              style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              
              {campaignsWithCoords.length > 0 && (
                <MapBounds positions={campaignsWithCoords.map(c => [c.latitude, c.longitude])} />
              )}

              {campaignsWithCoords.map((campaign, index) => (
                <Marker
                  key={campaign.id}
                  position={[campaign.latitude, campaign.longitude]}
                  icon={createCustomIcon(campaign.category)}
                >
                  <Popup>
                    <div className="p-1">
                      <h4 className="font-semibold">{campaign.name}</h4>
                      <p className="text-sm text-gray-600">{campaign.visit_address}</p>
                      <Badge className="mt-1 text-xs">{campaign.category}</Badge>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {showRoute && routePositions.length > 1 && (
                <Polyline
                  positions={routePositions}
                  color="#f97316"
                  weight={4}
                  opacity={0.8}
                  dashArray="10, 10"
                />
              )}
            </MapContainer>
          </div>
        </Card>
      </div>

      <div className="lg:col-span-1">
        <Card className="shadow-lg border-0">
          <CardHeader className="bg-gradient-to-r from-orange-50 to-white p-4 border-b">
            <div className="flex justify-between items-center">
              <CardTitle className="text-lg flex items-center gap-2">
                <Route className="w-5 h-5 text-orange-500" />
                동선 계획
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRouteOrder(campaignsWithCoords.map(c => c.id))}
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {orderedCampaigns.length === 0 ? (
              <p className="text-center text-slate-500 py-8">
                위치 정보가 있는 체험단이 없습니다
              </p>
            ) : (
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="route">
                  {(provided) => (
                    <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2">
                      {orderedCampaigns.map((campaign, index) => (
                        <Draggable key={campaign.id} draggableId={campaign.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                                snapshot.isDragging 
                                  ? 'bg-orange-50 border-orange-300 shadow-lg' 
                                  : 'bg-white border-slate-100 hover:border-orange-200'
                              }`}
                            >
                              <div {...provided.dragHandleProps}>
                                <GripVertical className="w-4 h-4 text-slate-400" />
                              </div>
                              <div 
                                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-sm font-medium"
                                style={{ backgroundColor: CATEGORY_ICONS[campaign.category]?.color || '#6b7280' }}
                              >
                                {index + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{campaign.name}</p>
                                <p className="text-xs text-slate-500 truncate">{campaign.visit_address}</p>
                              </div>
                              <Badge className="text-xs shrink-0" variant="outline">
                                {campaign.category}
                              </Badge>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}