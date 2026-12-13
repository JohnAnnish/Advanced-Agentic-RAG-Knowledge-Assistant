from typing import Literal
from typing_extensions import TypedDict
from pydantic import BaseModel, Field
from langgraph.graph import StateGraph, START, END
from langchain_core.prompts import ChatPromptTemplate

from .config import settings


class Grade(BaseModel):
    sufficient: bool = Field(description="Whether the passages sufficiently support answering the user's question")


class Answer(BaseModel):
    answer: str = Field(description="Answer using only supplied passage content, with inline [1], [2] citations")


class AgentState(TypedDict):
    original_question: str
    search_query: str
    documents: list
    sufficient: bool
    attempts: int
    rewritten: bool
    answer: str
    citations: list
    trace: list


def build_graph(retriever, llm):
    grade_model = llm.with_structured_output(Grade)
    answer_model = llm.with_structured_output(Answer)

    def retrieve(state: AgentState):
        candidates = retriever.search(state["search_query"])
        docs = retriever.rerank(state["original_question"], candidates)
        trace = state["trace"] + [{
            "stage": "hybrid_retrieval",
            "query": state["search_query"],
            "candidate_count": len(candidates),
            "selected_count": len(docs),
        }]
        return {"documents": docs, "attempts": state["attempts"] + 1, "trace": trace}

    def grade(state: AgentState):
        passages = "\n\n".join(d.page_content[:800] for d in state["documents"])
        if not passages:
            return {"sufficient": False, "trace": state["trace"] + [{"stage": "relevance_grade", "sufficient": False}]}
        result = grade_model.invoke(
            "Do these retrieved passages contain sufficient explicit information to answer "
            "the entire question? Judge conservatively.\n"
            f"Question: {state['original_question']}\nPassages:\n{passages}"
        )
        return {"sufficient": result.sufficient, "trace": state["trace"] + [
            {"stage": "relevance_grade", "sufficient": result.sufficient}
        ]}

    def rewrite(state: AgentState):
        prompt = (
            "Rewrite the question into one concise, specific document search query. "
            "Do not answer or introduce facts.\n"
            f"Original question: {state['original_question']}\n"
            f"Previous search: {state['search_query']}"
        )
        revised = llm.invoke(prompt).content.strip()
        if not isinstance(revised, str) or not revised:
            revised = state["original_question"]
        return {"search_query": revised[:300], "rewritten": True,
                "trace": state["trace"] + [{"stage": "query_rewrite", "query": revised[:300]}]}

    def generate(state: AgentState):
        if not state["sufficient"] or not state["documents"]:
            return {"answer": "I couldn't find enough evidence in the uploaded documents to answer that question.",
                    "citations": []}
        citations = []
        context = []
        for i, doc in enumerate(state["documents"], start=1):
            source = doc.metadata["source"]
            page = int(doc.metadata.get("page", 0)) + 1
            citations.append({"id": i, "source": source, "page": page})
            context.append(f"[{i}] {source} page {page}:\n{doc.page_content}")
        response = answer_model.invoke(
            "Use ONLY the cited passages to answer the original question. "
            "Cite each factual claim inline with [1], [2], etc. If any part "
            "is unsupported, state that explicitly. Never invent policies or citations.\n"
            f"Question: {state['original_question']}\n\n" + "\n\n".join(context)
        )
        # Only publish source labels actually referenced by the response.
        import re
        used = set(int(i) for i in re.findall(r"\[(\d+)\]", response.answer))
        valid = {c["id"] for c in citations}
        if used - valid:
            raise ValueError("Model returned a nonexistent citation")
        return {"answer": response.answer, "citations": [c for c in citations if c["id"] in used]}

    def route(state: AgentState):
        if state["sufficient"] or state["attempts"] >= settings.max_attempts:
            return "generate"
        return "rewrite"

    graph = StateGraph(AgentState)
    for name, fn in [("retrieve", retrieve), ("grade", grade), ("rewrite", rewrite), ("generate", generate)]:
        graph.add_node(name, fn)
    graph.add_edge(START, "retrieve")
    graph.add_edge("retrieve", "grade")
    graph.add_conditional_edges("grade", route, {"rewrite": "rewrite", "generate": "generate"})
    graph.add_edge("rewrite", "retrieve")
    graph.add_edge("generate", END)
    return graph.compile()
