export const businessContact = {
  phone: import.meta.env.VITE_BUSINESS_PHONE || "+234 813 387 2659",
  email: import.meta.env.VITE_BUSINESS_EMAIL || "rolanddesire628@gmail.com",
  whatsappNumber: (import.meta.env.VITE_BUSINESS_WHATSAPP || "+234 813 387 2659").replace(/\D/g, ""),
  logo: "/dee-hairlab-logo-transparent.png",
  fullLogo: "/dee-hairlab-logo.jpeg",
  social: {
    instagram: import.meta.env.VITE_SOCIAL_INSTAGRAM || "",
    facebook: import.meta.env.VITE_SOCIAL_FACEBOOK || "",
    tiktok: import.meta.env.VITE_SOCIAL_TIKTOK || "",
  },
};

export const whatsappUrl = (message = "Hello Dee HairLab, I would like to make an enquiry.") =>
  businessContact.whatsappNumber ? `https://wa.me/${businessContact.whatsappNumber}?text=${encodeURIComponent(message)}` : "";
