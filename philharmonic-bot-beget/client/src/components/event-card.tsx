import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock } from "lucide-react";
import type { Event } from "@shared/schema";

interface EventCardProps {
  event: Event;
}

export function EventCard({ event }: EventCardProps) {
  const handleTicketPurchase = () => {
    window.open(event.ticketUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="event-card bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md">
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold text-gray-900 text-sm leading-tight pr-2">
          {event.title}
        </h3>
        <Badge variant="secondary" className="text-xs flex-shrink-0">
          {event.ageRestriction}
        </Badge>
      </div>
      
      <p className="text-sm text-gray-600 mb-3">{event.artist}</p>
      
      <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mb-3">
        <div className="flex items-center">
          <Calendar className="w-3 h-3 mr-1" />
          <span>{event.date}</span>
        </div>
        <div className="flex items-center">
          <Clock className="w-3 h-3 mr-1" />
          <span>{event.time}</span>
        </div>
        <div className="flex items-center col-span-2">
          <MapPin className="w-3 h-3 mr-1" />
          <span>{event.venue}</span>
        </div>
      </div>
      
      <p className="text-gray-700 text-xs mb-3 leading-relaxed">
        {event.description}
      </p>
      
      <div className="flex justify-between items-center">
        <span className="text-blue-600 font-medium text-sm">
          {event.priceRange}
        </span>
        <Button 
          onClick={handleTicketPurchase}
          className="bg-blue-500 hover:bg-blue-600 text-white text-xs px-3 py-1 h-auto"
        >
          Купить билет
        </Button>
      </div>
    </div>
  );
}
