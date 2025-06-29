import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Mail } from "lucide-react";

interface NewsletterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewsletterModal({ open, onOpenChange }: NewsletterModalProps) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const { toast } = useToast();

  const subscribeMutation = useMutation({
    mutationFn: async (data: { email: string; phone?: string }) => {
      const response = await apiRequest("POST", "/api/contacts", {
        email: data.email,
        phone: data.phone || null,
        subscribed: true,
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Успешно!",
        description: data.message,
      });
      setEmail("");
      setPhone("");
      setConsent(false);
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось подписаться на рассылку. Попробуйте позже.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !consent) return;
    
    subscribeMutation.mutate({ email, phone });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center mb-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <Mail className="w-8 h-8 text-blue-500" />
            </div>
          </div>
          <DialogTitle className="text-center">Подписка на обновления</DialogTitle>
          <p className="text-gray-600 text-sm text-center">
            Будем присылать информацию о новых мероприятиях
          </p>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Input
              type="email"
              placeholder="Ваш email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          
          <div>
            <Input
              type="tel"
              placeholder="Ваш телефон (необязательно)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          
          <div className="flex items-start space-x-2">
            <Checkbox
              id="consent"
              checked={consent}
              onCheckedChange={(checked) => setConsent(checked as boolean)}
              required
            />
            <label htmlFor="consent" className="text-sm text-gray-600 leading-relaxed">
              Согласен на обработку персональных данных и получение рассылки
            </label>
          </div>
          
          <div className="flex space-x-3">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            <Button 
              type="submit" 
              className="flex-1 bg-blue-500 hover:bg-blue-600"
              disabled={!email || !consent || subscribeMutation.isPending}
            >
              {subscribeMutation.isPending ? "Подписываюсь..." : "Подписаться"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
