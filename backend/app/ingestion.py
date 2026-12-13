import hashlib
from pathlib import Path
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter


DATA_DIR = Path(__file__).resolve().parents[1] / "data" / "documents"
splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=90)


def list_pdfs():
    return sorted(DATA_DIR.rglob("*.pdf"))


def corpus_fingerprint():
    digest = hashlib.sha256()
    for path in list_pdfs():
        digest.update(str(path.relative_to(DATA_DIR)).encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def load_documents():
    chunks = []
    for path in list_pdfs():
        pages = PyPDFLoader(str(path)).load()
        source = str(path.relative_to(DATA_DIR)).replace("\\", "/")
        for index, doc in enumerate(splitter.split_documents(pages)):
            doc.metadata["source"] = source
            doc.metadata["department"] = path.parent.name if path.parent != DATA_DIR else "General"
            doc.metadata["document_type"] = path.stem
            doc.metadata["chunk_id"] = hashlib.sha256(
                (source + ":" + str(doc.metadata.get("page", 0)) + ":" + str(index) + ":" + doc.page_content).encode()
            ).hexdigest()[:16]
            chunks.append(doc)
    return chunks
