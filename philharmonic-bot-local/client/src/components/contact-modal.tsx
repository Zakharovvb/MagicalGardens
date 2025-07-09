import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Phone, Mail, Clock } from "lucide-react";

interface ContactModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ContactModal({ open, onOpenChange }: ContactModalProps) {
  const handleCall = () => {
    window.open('tel:+74212302543', '_self');
  };

  const handleEmail = () => {
    window.open('mailto:info@philharmonic-khv.ru', '_self');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Контактная информация</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="flex items-start space-x-3">
            <Phone className="w-5 h-5 text-blue-500 mt-0.5" />
            <div>
              <p className="font-medium text-gray-900">Телефон кассы</p>
              <p className="text-gray-600">+7 (4212) 30-25-43</p>
            </div>
          </div>
          
          <div className="flex items-start space-x-3">
            <Mail className="w-5 h-5 text-blue-500 mt-0.5" />
            <div>
              <p className="font-medium text-gray-900">Email</p>
              <p className="text-gray-600">info@philharmonic-khv.ru</p>
            </div>
          </div>
          
          <div className="flex items-start space-x-3">
            <Clock className="w-5 h-5 text-blue-500 mt-0.5" />
            <div>
              <p className="font-medium text-gray-900">Часы работы кассы</p>
              <p className="text-gray-600">
                Пн-Пт: 10:00-19:00<br />
                Сб-Вс: 10:00-18:00
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex space-x-3 mt-6">
          <Button onClick={handleCall} className="flex-1 bg-blue-500 hover:bg-blue-600">
            Позвонить
          </Button>
          <Button onClick={handleEmail} variant="outline" className="flex-1">
            Написать
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
