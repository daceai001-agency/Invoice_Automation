def test_package_importable():
    import invoice_automation
    assert invoice_automation.__version__ == "0.1.0"
