/* ==========================================================
   PentraSec — site configuration
   ----------------------------------------------------------
   CONTACT FORM
   The form does not send anything until `formEndpoint` is set.
   Any service that accepts a JSON POST works, for example:
     - Formspree:  https://formspree.io/f/xxxxxxxx
     - Basin, Getform, Web3Forms, or your own API route
   The payload is: { name, email, company, service, message }
   A 2xx response shows the success state; anything else shows
   an error with a retry.
   ========================================================== */
window.PENTRASEC_CONFIG = {
  formEndpoint: "",          // <- set this to enable submissions
  formTimeoutMs: 15000,
  subject: "New PentraSec engagement request"
};
