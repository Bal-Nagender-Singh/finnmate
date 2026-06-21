import sys
sys.path.append(r"d:\Finnmate\ai-service")
from services.neysa_service import NeysaService

print("Testing DeepSeek endpoint:")
res_deepseek = NeysaService.chat_complete(
    system_prompt="You are a helpful assistant.",
    user_prompt="Tell me a joke about dogs",
    model="deepseek"
)
print("DeepSeek Response:")
print(res_deepseek)

print("\nTesting Qwen endpoint:")
res_qwen = NeysaService.chat_complete(
    system_prompt="You are a helpful assistant.",
    user_prompt="Tell me a joke about dogs",
    model="qwen"
)
print("Qwen Response:")
print(res_qwen)
