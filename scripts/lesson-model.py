"""Run one local, data-only model request. Read the prompt on stdin, never argv."""
import json
import sys

from mlx_lm import generate, load
from mlx_lm.sample_utils import make_sampler

request = json.load(sys.stdin)
model, tokenizer = load(sys.argv[1], tokenizer_config={"trust_remote_code": False})
prompt = tokenizer.apply_chat_template(request, add_generation_prompt=True, tokenize=False, enable_thinking=False)
limit = 512 if "--review" in sys.argv[2:] else 8 if "--classify" in sys.argv[2:] else 1500
answer = generate(model, tokenizer, prompt=prompt, max_tokens=limit,
                  sampler=make_sampler(temp=0.0), verbose=False)
print(answer)
