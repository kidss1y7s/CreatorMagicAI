CreatorMagic AI - Customer Login + Account + Manual UPI Payment Frontend

Integrated with the supplied Cloudflare Worker v4.1 endpoints:
- POST /api/auth/request-otp
- POST /api/auth/verify-otp
- GET  /api/auth/me
- POST /api/auth/logout
- GET  /api/payments/packages
- POST /api/payments/upi/submit
- GET  /api/payments/history
- GET  /api/admin/payments?status=pending
- POST /api/admin/payments/approve
- POST /api/admin/payments/reject

Customer flow:
1. Customer enters email and requests OTP.
2. Customer verifies OTP and receives a session token.
3. Token is stored in browser localStorage as cm_auth_token.
4. Account dashboard displays email, role and credit balance from /api/auth/me.
5. Customer submits a UPI package and UTR while logged in.
6. Payment history displays pending / approved / rejected status.
7. Admin logs in with the configured admin email and enters ADMIN_SECRET to load and review pending payments.

UPI ID and packages are loaded from /api/payments/packages.
Admin email default in supplied Worker is kidss1y7s@gmail.com. If ADMIN_EMAIL is set in Worker, update CM_ACCOUNT.adminEmail in script.js to match.

IMPORTANT BACKEND LIMITATION:
The supplied Worker adds credits after payment approval, but its AI studio endpoints (/api/image, /api/video, /api/reel, /api/story) do not authenticate customers or deduct credits. Therefore this frontend can display the current balance and approved credit additions, but AI usage will NOT reduce the balance until the Worker generation endpoints are updated with session authentication and credit deductions. Do not advertise paid credit consumption as active until that backend change is deployed.

No Cloudflare Worker, D1 database, secrets or existing customer records were changed.

