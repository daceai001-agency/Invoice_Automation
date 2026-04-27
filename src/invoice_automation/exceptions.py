class QBOError(Exception):
    def __init__(self, message: str, *, status_code: int | None = None, response_body=None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.response_body = response_body

class QBOAuthError(QBOError): ...
class QBONotFoundError(QBOError): ...
class QBOValidationError(QBOError): ...
class QBOServerError(QBOError): ...

class QBORateLimitError(QBOError):
    def __init__(self, message: str, *, status_code: int | None = None, response_body=None, retry_after: int | None = None) -> None:
        super().__init__(message, status_code=status_code, response_body=response_body)
        self.retry_after = retry_after
