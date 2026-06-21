import sys
sys.path.append(r"d:\Finnmate\ai-service")
import agents.research_answer_agent
import inspect
print(inspect.getsource(agents.research_answer_agent.run))
