// lib/pushKeys.ts: the PUBLIC half of PuffPrice's web-push key pair (Dec 27, 2026).
// Public by design: browsers need it to subscribe. The private half lives only in
// Vercel as VAPID_PRIVATE_KEY (Matthew's copy: ~/.config/puffprice/vapid-private.txt).
// Browser-safe: no imports.
export const VAPID_PUBLIC_KEY = "BMtzIGixiHaEA_iW3HUyjoLTzkwpr8rja0Evw8zT2-BxlSN7BVbquKiTcx7vK8uTokO91Fc23GCqe9IYmd53RWQ";
