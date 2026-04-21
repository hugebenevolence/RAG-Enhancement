from __future__ import annotations

from pathlib import Path

from langchain_community.document_loaders import PyPDFLoader
from langchain_core.documents import Document
from tqdm import tqdm

from raglab.text import clean_vietnamese_text


class SimpleLoader:
    def load_pdf(self, pdf_file: str | Path) -> list[Document]:
        docs = PyPDFLoader(str(pdf_file), extract_images=True).load()
        for doc in docs:
            doc.page_content = clean_vietnamese_text(doc.page_content)
        return docs

    def load_dir(self, dir_path: str | Path) -> list[Document]:
        pdf_files = sorted(Path(dir_path).glob("*.pdf"))
        if not pdf_files:
            raise ValueError(f"No PDF files found in {dir_path}")

        all_docs: list[Document] = []
        for pdf_file in tqdm(pdf_files, desc="Loading PDFs"):
            try:
                all_docs.extend(self.load_pdf(pdf_file))
            except Exception as exc:
                print(f"Error loading {pdf_file}: {exc}")
        return all_docs
