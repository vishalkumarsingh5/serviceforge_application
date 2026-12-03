"""Estimate refund-agent token usage and daily cost."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Design:
    name: str
    system_chars: int
    kb_chars: int
    ticket_chars: int
    primary_output_chars: int
    critic_context_chars: int
    critic_output_chars: int
    model_calls_per_ticket: float


TICKET_VOLUME = 8_000
CHARS_PER_TOKEN = 4
INPUT_PRICE_PER_MILLION = 2.50
OUTPUT_PRICE_PER_MILLION = 10.00
UNCERTAIN_REQUEST_RATE = 0.02
EXTRA_MODEL_CALLS_PER_UNCERTAIN_REQUEST = 1

NAIVE = Design(
    name="Naive",
    system_chars=900,
    kb_chars=5_000,
    ticket_chars=300,
    primary_output_chars=600,
    critic_context_chars=6_800,
    critic_output_chars=400,
    model_calls_per_ticket=2.0,
)

OPTIMIZED = Design(
    name="Optimized",
    system_chars=900,
    kb_chars=800,
    ticket_chars=300,
    primary_output_chars=300,
    critic_context_chars=500,
    critic_output_chars=150,
    model_calls_per_ticket=2.0,
)


def estimate(design: Design) -> dict:
    primary_input_chars = design.system_chars + design.kb_chars + design.ticket_chars
    critic_input_chars = design.critic_context_chars

    primary_input_tokens = primary_input_chars / CHARS_PER_TOKEN
    primary_output_tokens = design.primary_output_chars / CHARS_PER_TOKEN
    critic_input_tokens = critic_input_chars / CHARS_PER_TOKEN
    critic_output_tokens = design.critic_output_chars / CHARS_PER_TOKEN

    tokens_per_ticket = (
        primary_input_tokens
        + primary_output_tokens
        + critic_input_tokens
        + critic_output_tokens
    )

    # A 2% uncertain-request rate causes one additional compact model call.
    retry_input_tokens = 200
    retry_output_tokens = 100
    extra_tokens_per_uncertain_ticket = retry_input_tokens + retry_output_tokens
    uncertain_extra_tokens = TICKET_VOLUME * UNCERTAIN_REQUEST_RATE * extra_tokens_per_uncertain_ticket

    input_tokens_per_ticket = (
        primary_input_tokens + critic_input_tokens
        + (retry_input_tokens * UNCERTAIN_REQUEST_RATE)
    )
    output_tokens_per_ticket = (
        primary_output_tokens + critic_output_tokens
        + (retry_output_tokens * UNCERTAIN_REQUEST_RATE)
    )

    daily_input_tokens = TICKET_VOLUME * input_tokens_per_ticket
    daily_output_tokens = TICKET_VOLUME * output_tokens_per_ticket
    daily_input_cost = daily_input_tokens / 1_000_000 * INPUT_PRICE_PER_MILLION
    daily_output_cost = daily_output_tokens / 1_000_000 * OUTPUT_PRICE_PER_MILLION

    return {
        "primary_input_tokens": primary_input_tokens,
        "primary_output_tokens": primary_output_tokens,
        "critic_input_tokens": critic_input_tokens,
        "critic_output_tokens": critic_output_tokens,
        "tokens_per_ticket": tokens_per_ticket + uncertain_extra_tokens / TICKET_VOLUME,
        "daily_input_tokens": daily_input_tokens,
        "daily_output_tokens": daily_output_tokens,
        "daily_input_cost": daily_input_cost,
        "daily_output_cost": daily_output_cost,
        "daily_total_cost": daily_input_cost + daily_output_cost,
    }


def main() -> None:
    naive = estimate(NAIVE)
    optimized = estimate(OPTIMIZED)

    print("Refund Agent Token and Cost Estimate")
    print(f"Tickets/day: {TICKET_VOLUME:,}")
    print(f"Characters/token: {CHARS_PER_TOKEN}")
    print(f"Input price: ${INPUT_PRICE_PER_MILLION:.2f}/1M tokens")
    print(f"Output price: ${OUTPUT_PRICE_PER_MILLION:.2f}/1M tokens")
    print(f"Uncertain provider result rate: {UNCERTAIN_REQUEST_RATE:.1%}")

    for estimate_result in (naive, optimized):
        design = NAIVE if estimate_result is naive else OPTIMIZED
        print(f"\n{design.name}")
        print(f"  Primary input: {estimate_result['primary_input_tokens']:,.0f} tokens")
        print(f"  Primary output: {estimate_result['primary_output_tokens']:,.0f} tokens")
        print(f"  Critic input: {estimate_result['critic_input_tokens']:,.0f} tokens")
        print(f"  Critic output: {estimate_result['critic_output_tokens']:,.0f} tokens")
        print(f"  Total: {estimate_result['tokens_per_ticket']:,.0f} tokens/ticket")
        print(f"  Daily input: {estimate_result['daily_input_tokens']:,.0f} tokens")
        print(f"  Daily output: {estimate_result['daily_output_tokens']:,.0f} tokens")
        print(f"  Daily cost: ${estimate_result['daily_total_cost']:,.2f}")
        print(f"  Cost/ticket: ${estimate_result['daily_total_cost'] / TICKET_VOLUME:.5f}")

    savings = naive["daily_total_cost"] - optimized["daily_total_cost"]
    percent = savings / naive["daily_total_cost"] * 100
    print(f"\nDaily savings: ${savings:,.2f} ({percent:.1f}%)")


if __name__ == "__main__":
    main()
