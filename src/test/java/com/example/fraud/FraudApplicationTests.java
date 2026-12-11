package com.example.fraud;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;
import java.lang.reflect.Proxy;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class FraudApplicationTests {
	@Test
	void analystCanConfirmFraud() {
		Transaction transaction = new Transaction();
		transaction.setStatus(Transaction.Status.FLAGGED);
		TransactionRepository repository = repositoryFor(transaction);
		ReviewController controller = new ReviewController(repository);
		Authentication authentication = mock(Authentication.class);
		when(authentication.getName()).thenReturn("analyst1");

		Transaction result = controller.review(
				10L,
				new ReviewController.ReviewRequest(Transaction.ReviewStatus.CONFIRMED_FRAUD),
				authentication);

		assertEquals(Transaction.ReviewStatus.CONFIRMED_FRAUD, result.getReviewStatus());
		assertEquals("analyst1", result.getReviewedBy());
		assertNotNull(result.getReviewedAt());
	}

	@Test
	void reviewRejectsApprovedTransaction() {
		Transaction transaction = new Transaction();
		transaction.setStatus(Transaction.Status.APPROVED);
		ReviewController controller = new ReviewController(repositoryFor(transaction));

		ResponseStatusException error = assertThrows(
				ResponseStatusException.class,
				() -> controller.review(
						11L,
						new ReviewController.ReviewRequest(Transaction.ReviewStatus.FALSE_ALARM),
						mock(Authentication.class)));

		assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
	}

	@Test
	void reviewRejectsUnreviewedVerdict() {
		ReviewController controller = new ReviewController(repositoryFor(null));
		ResponseStatusException error = assertThrows(
				ResponseStatusException.class,
				() -> controller.review(
						12L,
						new ReviewController.ReviewRequest(Transaction.ReviewStatus.UNREVIEWED),
						mock(Authentication.class)));

		assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
	}

	private TransactionRepository repositoryFor(Transaction transaction) {
		return (TransactionRepository) Proxy.newProxyInstance(
				TransactionRepository.class.getClassLoader(),
				new Class<?>[]{TransactionRepository.class},
				(proxy, method, arguments) -> {
					if ("findById".equals(method.getName())) {
						return Optional.ofNullable(transaction);
					}
					if ("save".equals(method.getName())) {
						return arguments[0];
					}
					if ("toString".equals(method.getName())) {
						return "TransactionRepository proxy";
					}
					if ("hashCode".equals(method.getName())) {
						return System.identityHashCode(proxy);
					}
					if ("equals".equals(method.getName())) {
						return proxy == arguments[0];
					}
					return null;
				});
	}
}
