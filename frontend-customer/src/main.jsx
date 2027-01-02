import React from "react";
import { createRoot } from "react-dom/client";
import BookingApp from "./BookingApp";

const container = document.getElementById("booking-root");
if (container) {
  createRoot(container).render(<BookingApp />);
}
