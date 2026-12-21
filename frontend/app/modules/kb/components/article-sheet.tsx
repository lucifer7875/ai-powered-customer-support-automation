import { useForm, type UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';

import { EntitySheet } from '~/shared/components/entity-sheet';
import { SelectField, TextareaField, TextField } from '~/shared/components/form-fields';
import { validationMessages } from '~/shared/constants/messages';
import { apiPost, apiPut } from '~/shared/lib/api';
import type { KbArticle, KbArticleInput } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError, toastError } from '~/shared/lib/errors';
import { showFirstError } from '~/shared/lib/validation';

import {
  articleToForm,
  CATEGORY_OPTIONS,
  EMPTY_KB_FORM,
  KB_LIMITS,
  type KbForm,
} from '../constants';

const FIELD_ORDER = ['title', 'category', 'content'] as const;

/** Required + length rule on the trimmed text (the server trims before it checks). */
function lengthRule(label: string, limits: { min: number; max: number }) {
  return {
    required: validationMessages.required(label),
    validate: (value: string) => {
      const length = value.trim().length;
      if (length >= limits.min && length <= limits.max) return true;
      return validationMessages.lengthBetween(limits.min, limits.max);
    },
  };
}

const RULES = {
  title: lengthRule('Title', KB_LIMITS.title),
  category: { required: validationMessages.required('Category') },
  content: lengthRule('Content', KB_LIMITS.content),
};

/** `PUT /api/kb/articles/{id}` for an existing article, else `POST /api/kb/articles`. */
async function saveArticle(article: KbArticle | null, values: KbForm) {
  const body: KbArticleInput = {
    title: values.title.trim(),
    content: values.content.trim(),
    // `category` is required by RULES, so it is never '' here.
    category: values.category as KbArticleInput['category'],
  };
  if (article) {
    await apiPut<KbArticle>(`/api/kb/articles/${article.id}`, body);
    toast.success('Article saved');
    return;
  }
  await apiPost<KbArticle>('/api/kb/articles', body);
  toast.success('Article added');
}

/** Field errors go on the form; EMBEDDING_FAILED gets a friendly toast; other errors the server's. */
function showSaveError(error: unknown, setError: UseFormSetError<KbForm>) {
  const parsed = parseError(error);
  if (applyFieldErrors(parsed.fieldErrors, setError, FIELD_ORDER)) return;
  if (parsed.code === 'EMBEDDING_FAILED') {
    toast.error('Could not index article, try again');
    return;
  }
  toastError(error);
}

function sheetTitle(article: KbArticle | null, canEdit: boolean) {
  if (!article) return 'Add article';
  return canEdit ? 'Edit article' : 'Article';
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Add / edit a KB article in a side sheet (FE-008). Saving re-embeds the article on
 * the server, so the button reads "Saving and indexing..." while the request runs. Without
 * `canEdit` the sheet only shows the article. `DUPLICATE_TITLE` lands on the title field.
 * Mount it with a `key` per article.
 */
export function ArticleSheet({
  article,
  canEdit,
  onClose,
  onSaved,
}: {
  /** The article to show or edit, or `null` to add one. */
  article: KbArticle | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const form = useForm<KbForm>({
    defaultValues: article ? articleToForm(article) : EMPTY_KB_FORM,
  });
  const saving = form.formState.isSubmitting;
  const readOnly = !canEdit;

  async function submit(values: KbForm) {
    try {
      await saveArticle(article, values);
      onSaved();
      onClose();
    } catch (error) {
      showSaveError(error, form.setError);
    }
  }

  return (
    <EntitySheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={sheetTitle(article, canEdit)}
      description={
        readOnly ? undefined : 'The AI searches these articles before it drafts a reply.'
      }
      submitLabel={saving ? 'Saving and indexing...' : 'Save'}
      submitting={saving}
      readOnly={readOnly}
      onSubmit={form.handleSubmit(submit, showFirstError(form, FIELD_ORDER))}
    >
      <TextField
        control={form.control}
        name="title"
        label="Title"
        rules={RULES.title}
        disabled={readOnly}
        autoComplete="off"
        autoFocus={!readOnly}
      />
      <SelectField
        control={form.control}
        name="category"
        label="Category"
        rules={RULES.category}
        disabled={readOnly}
        options={CATEGORY_OPTIONS}
      />
      <TextareaField
        control={form.control}
        name="content"
        label="Content"
        rules={RULES.content}
        disabled={readOnly}
        rows={14}
        maxLength={KB_LIMITS.content.max}
      />
    </EntitySheet>
  );
}
