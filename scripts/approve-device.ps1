param(
    [Parameter(Mandatory=$true)]
    [string]$DeviceId,

    [Parameter(Mandatory=$true)]
    [string]$OwnerId
)

$ErrorActionPreference = "Stop"

if ($DeviceId -cnotmatch '^[0-9a-f]{16}$') {
    throw "Invalid device ID"
}

if ($OwnerId -notmatch '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') {
    throw "Invalid owner ID"
}

$query = "SELECT device_id, owner_id, status, created_at FROM public.device_registrations WHERE device_id = '$DeviceId' AND owner_id = '$OwnerId';"

npx.cmd supabase db query --remote --read-only $query

if ($LASTEXITCODE -ne 0) {
    throw "Device lookup failed"
}

$confirm = Read-Host "Type APPROVE to approve this device"

if ($confirm -cne "APPROVE") {
    Write-Host "Approval cancelled"
    exit
}

$query = "UPDATE public.device_registrations SET status = 'approved', approved_at = now() WHERE device_id = '$DeviceId' AND owner_id = '$OwnerId' AND status = 'pending' RETURNING device_id, owner_id, status, approved_at;"

npx.cmd supabase db query --remote $query --yes

if ($LASTEXITCODE -ne 0) {
    throw "Approval failed"
}
