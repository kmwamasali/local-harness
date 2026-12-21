"""Small-model GRPO starter. Run on a Hugging Face model directory, not an Ollama tag."""
import argparse
import json
from pathlib import Path

from datasets import Dataset
from peft import LoraConfig
from trl import GRPOConfig, GRPOTrainer


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, help="HF model ID or local Transformers checkpoint directory")
    parser.add_argument("--data", required=True, help="JSONL rows with prompt and target fields")
    parser.add_argument("--output", default="runs/nodedesk-grpo")
    parser.add_argument("--steps", type=int, default=20)
    parser.add_argument("--generations", type=int, default=2)
    args = parser.parse_args()

    rows = [json.loads(line) for line in Path(args.data).read_text(encoding="utf-8").splitlines() if line.strip()]
    if not rows or any("prompt" not in row or "target" not in row for row in rows):
        raise SystemExit("Dataset must contain JSONL rows with both 'prompt' and 'target'.")
    dataset = Dataset.from_list(rows)
    targets = {row["prompt"]: row["target"] for row in rows}

    def answer_match_reward(prompts, completions, **kwargs):
        scores = []
        for prompt, completion in zip(prompts, completions):
            text = completion[-1]["content"] if isinstance(completion, list) else str(completion)
            target = str(targets.get(prompt, "")).strip().casefold()
            scores.append(1.0 if target and target in text.casefold() else 0.0)
        return scores

    config = GRPOConfig(
        output_dir=args.output,
        max_steps=args.steps,
        per_device_train_batch_size=max(2, args.generations),
        gradient_accumulation_steps=1,
        num_generations=args.generations,
        max_completion_length=96,
        learning_rate=5e-6,
        logging_steps=1,
        save_steps=args.steps,
        report_to="none",
        use_cpu=True,
    )
    trainer = GRPOTrainer(
        model=args.model,
        reward_funcs=answer_match_reward,
        args=config,
        train_dataset=dataset,
        peft_config=LoraConfig(r=8, lora_alpha=16, lora_dropout=0.05, task_type="CAUSAL_LM"),
    )
    trainer.train()
    trainer.save_model(args.output)
    print(f"Saved LoRA adapter to {args.output}")


if __name__ == "__main__":
    main()
