from invoice_automation.models import CompanyInfo

def test_company_info_parses_qbo_payload():
    payload = {
        "CompanyName": "Sandbox Co",
        "LegalName": "Sandbox Co LLC",
        "Country": "US",
        "Id": "1",
        "SyncToken": "0",
        "MetaData": {"CreateTime": "2026-04-27T01:13:16-07:00"},
    }
    info = CompanyInfo.model_validate(payload)
    assert info.company_name == "Sandbox Co"
    assert info.legal_name == "Sandbox Co LLC"
    assert info.country == "US"
    assert info.id == "1"
    assert info.sync_token == "0"
