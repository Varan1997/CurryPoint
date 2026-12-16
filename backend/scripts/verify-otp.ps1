$body = @{
    mobile = "7893858514"
    otp = "890067"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri 'http://localhost:5000/api/v1/auth/partner/verify-otp' `
    -Method Post `
    -Body $body `
    -ContentType 'application/json' `
    -UseBasicParsing

$response.Content | ConvertFrom-Json | ConvertTo-Json
