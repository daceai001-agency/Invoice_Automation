from invoice_automation.models import CompanyInfo, Vendor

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


def test_vendor_parses_qbo_payload():
    payload = {
        "Id": "42", "SyncToken": "1", "DisplayName": "Acme",
        "PrimaryEmailAddr": {"Address": "a@b.com"}, "Active": True,
    }
    v = Vendor.model_validate(payload)
    assert v.id == "42"
    assert v.display_name == "Acme"
    assert v.primary_email == "a@b.com"
    assert v.active is True

def test_vendor_handles_missing_email():
    payload = {"Id": "42", "SyncToken": "0", "DisplayName": "Acme", "Active": True}
    v = Vendor.model_validate(payload)
    assert v.primary_email is None

def test_vendor_to_create_payload():
    v = Vendor(display_name="Acme", primary_email="a@b.com")
    assert v.to_create_payload() == {
        "DisplayName": "Acme",
        "PrimaryEmailAddr": {"Address": "a@b.com"},
    }

def test_vendor_to_create_payload_no_email():
    v = Vendor(display_name="Acme")
    assert v.to_create_payload() == {"DisplayName": "Acme"}
