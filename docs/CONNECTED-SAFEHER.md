# Run the connected SafeHer app

## 1. Use the official app folder

Open the **repository root** in VS Code (the folder with this `README.md`, `Start-SafeHer.ps1`, `backend` and `frontend`). Stay at this level. Do not enter the duplicate `women-safety-platform-safeher-final` folder or open one of the offline HTML files to test live sharing.

On Windows, install Python 3.13 or 3.12 with the Windows `py` launcher. In VS Code PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-SafeHer.ps1
```

This command applies the execution-policy setting only to the child PowerShell process. It creates/reuses `C:\Users\<you>\shenv`, a short path that avoids the Windows path-length problem, installs the runtime, generates a local secret only if needed, and starts the backend. The local test database defaults to `backend/safeher-live-test.db`. Keep the terminal open. Open **http://127.0.0.1:8000/app/** when it says `Application startup complete`. If the dependency install fails, address the first `pip` error before trying to start Uvicorn.

Manual Linux/macOS: use Python 3.13, create a venv, install `backend/requirements-live.txt`, generate and store a strong `SECRET_KEY` in `backend/.env`, then in `backend/` run `python -m uvicorn main:app --env-file .env --host 127.0.0.1 --port 8000` with the venv interpreter. Never commit the key or database.

## 2. Set up your test Rider, Driver and Admin

1. Create three distinct test accounts at `/app/`. Use separate visible browser windows or profiles so one login doesn't disrupt the others. For tests, use made-up account details and a synthetic licence image. Do not use real personal documents.
2. In a **second PowerShell terminal** at the repo root, set the same DB path as the server and promote your test admin account. Replace `admin@example.com` with the email you signed up using:
   ```powershell
   Set-Location .\backend
   $env:SAFEHER_DB_PATH = Join-Path $PWD.Path 'safeher-live-test.db'
   $python = Join-Path $HOME 'shenv\Scripts\python.exe'
   & $python .\make_trip_admin.py admin@example.com
   ```
3. Sign out and sign back in on the Admin account. As Driver, apply with a vehicle type such as **Auto** and a synthetic licence. As Admin, open the application, approve after test review, and set a per-kilometre fare. As Driver, tap **Go online**. Local admin promotion is not exposed as a public web endpoint.

## 3. Test one ride all the way through

1. As Rider, book **MG Road Metro Station → Cubbon Park**, with a current or future time (IST) and the same vehicle type your Driver registered. The Driver accepts. Open **My bookings** as Rider to see the pickup PIN.
2. As Driver, enter that PIN, allow browser location permission and open **Track live**. The map shows a dashed planned route, a green actual trail as fixes arrive, and the most recent fix. For a meaningful GPS test, use a device near the sample route or a mock location in developer tools. Keep the Driver page visible.
3. Tap **Share live location** as Rider or Driver. Leave the checkbox off for a **position-only** link, or check **Include the route and travelled path** to show pickup, destination and trail. Tap **Create / replace link**. Copy the SafeHer `/app/#share=…` URL. This is not a Google Maps pin.
4. Open it in a separate recipient browser or an incognito window; no login is needed for the viewer. Check that **Last fix** updates. With route sharing enabled, A and B mark the endpoints; the green line needs at least two fixes. Try **Stop sharing** and **End ride**. The expired/stopped page should appear on the recipient side. Replacing a link invalidates the old one. Links also expire after an hour. Send them only to trusted recipients.

## 4. Test between phones — requires hosting

`127.0.0.1` means *this device*; it will never point a second phone to your computer. Deploy the top-level app to a host with HTTPS, set a strong `SECRET_KEY` as a server-side setting, and provision persistent storage for SQLite. Run **one app instance** for this SQLite setup; the migration path for a multi-instance service is a managed database. Serve all `/app/` pages and API routes on **the same origin**. Check `/health` before onboarding the two test accounts. On the driver phone, open the HTTPS `/app/`, grant GPS, and send a newly created link to the recipient phone. Mobile browsers may pause updates when the driver page is backgrounded or the phone is locked.

An optional `Dockerfile` starts the canonical app on port 8000 for a host or reverse proxy. Provide `SECRET_KEY` securely and mount writable persistent storage at `/var/lib/safeher` (container user ID `10001`); do not expose the container’s plain HTTP port directly to the public. This is a pilot deployment, not a claim of production readiness. Put a public pilot behind suitable abuse protection and a privacy review. No host, domain, account or production deployment is provisioned by this repository update.

## 5. Check safety directory

In **Check safety**, open **Hospitals and police stations** and toggle **Show these places on the map**. Each card links to its source and lists the date the source was checked. The pilot covers Bowring Hospital, St. Martha’s Hospital, Cubbon Park Police Station and Shivajinagar **Traffic** Police Station. An OpenStreetMap pin is labelled approximate. These are published contact details, not independently confirmed response, hours, staffing or availability. The layer does not affect historical scores or routing. No traffic or closures are displayed as live; a licensed live feed with Bengaluru coverage would be a separate update.
