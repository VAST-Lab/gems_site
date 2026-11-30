import { createContext, useContext, useState, useEffect } from "react";

const ModelsContext = createContext();

export function ModelsProvider({ children }) {
  const [models, setModels] = useState([]);
  const [vaultPreviews, setVaultPreviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [activeTags, setActiveTags] = useState(new Set());

  useEffect(() => {
    async function fetchModels() {
      const base = import.meta.env.BASE_URL || "/";
      try {
        const [modelsRes, vaultRes] = await Promise.all([
          fetch(`${base}models.json`),
          fetch(`${base}vault_models.json`).catch(() => null),
        ]);

        if (modelsRes.ok) {
          const data = await modelsRes.json();
          setModels(Array.isArray(data) ? data : []);
        }

        if (vaultRes && vaultRes.ok) {
          const vaultData = await vaultRes.json();
          const normalized = (Array.isArray(vaultData) ? vaultData : []).map((item) => {
            const linkedId = item.supabase_id || item.id;
            return {
              ...item,
              id: linkedId,
              supabase_id: linkedId,
              isVaultPreview: true,
            };
          });
          setVaultPreviews(normalized);
        }
      } catch (error) {
        console.error("Error fetching models:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchModels();
  }, []);

  const toggleTag = (tag) => {
    setActiveTags((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(tag)) newSet.delete(tag);
      else newSet.add(tag);
      return newSet;
    });
  };

  const clearTags = () => setActiveTags(new Set());

  return (
    <ModelsContext.Provider
      value={{
        models,
        vaultPreviews,
        isLoading,
        query,
        setQuery,
        activeTags,
        toggleTag,
        clearTags,
      }}
    >
      {children}
    </ModelsContext.Provider>
  );
}

export const useModels = () => useContext(ModelsContext);
