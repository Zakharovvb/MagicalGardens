import { useState, useEffect } from "react";
import { ChatInterface } from "@/components/chat-interface";
import { ContactModal } from "@/components/contact-modal";
import { NewsletterModal } from "@/components/newsletter-modal";

export default function ChatPage() {
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isNewsletterModalOpen, setIsNewsletterModalOpen] = useState(false);

  useEffect(() => {
    document.title = "Консультант Хабаровской краевой филармонии";
  }, []);

  return (
    <div className="min-h-screen">
      <ChatInterface 
        onShowContact={() => setIsContactModalOpen(true)}
        onShowNewsletter={() => setIsNewsletterModalOpen(true)}
      />
      
      <ContactModal 
        open={isContactModalOpen} 
        onOpenChange={setIsContactModalOpen} 
      />
      
      <NewsletterModal 
        open={isNewsletterModalOpen} 
        onOpenChange={setIsNewsletterModalOpen} 
      />
    </div>
  );
}
