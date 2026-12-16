import { useState } from "react";

function NewCaseForm({
  onCreate,
  onCancel,
  initialCategory,
  existingCase,
  saving = false,
}) {
  const [title, setTitle] = useState(existingCase?.title || "");

  const [description, setDescription] = useState(
    existingCase?.description || "",
  );

  const [category, setCategory] = useState(initialCategory || "court");

  const [city, setCity] = useState(existingCase?.city || "");

  const [language, setLanguage] = useState(existingCase?.language || "English");

  function handleSubmit(e) {
    e.preventDefault();

    if (
      title.trim().length < 3 ||
      description.trim().length < 10 ||
      !city.trim()
    ) {
      alert("Please enter valid case details");
      return;
    }

    const newCase = {
      ...existingCase,
      id: existingCase?.id ?? crypto.randomUUID(),
      title: title.trim(),
      description: description.trim(),
      category,
      city: city.trim(),
      language,
      status: existingCase?.status || "Submitted",
    };

    onCreate(newCase);
  }

  return (
    <div className="panel form-panel">
      <p className="eyebrow">My cases</p>
      <h1>{existingCase ? "Edit Case" : "Create New Case"}</h1>

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="title">Case Title</label>

          <input
            id="title"
            type="text"
            placeholder="Enter case title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            minLength={3}
            maxLength={100}
            required
          />
        </div>

        <div>
          <label htmlFor="description">Description</label>

          <textarea
            rows={4}
            id="description"
            placeholder="Describe your problem"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            minLength={10}
            maxLength={3000}
            required
          />
        </div>

        <div>
          <label htmlFor="category">Category</label>

          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          >
            <option value="court">Court Help</option>
            <option value="consumer">Consumer Help</option>
            <option value="fir">FIR & Police Help</option>
          </select>
        </div>

        <div>
          <label htmlFor="city">City</label>

          <input
            id="city"
            type="text"
            placeholder="Enter your city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            maxLength={80}
            required
          />
        </div>

        <div>
          <label htmlFor="language">Language</label>

          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
          </select>
        </div>

        <button className="btn primary" type="submit" disabled={saving}>
          {saving ? "Saving..." : existingCase ? "Update Case" : "Create Case"}
        </button>

        <button
          className="btn secondary"
          type="button"
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </button>
      </form>
    </div>
  );
}

export default NewCaseForm;
