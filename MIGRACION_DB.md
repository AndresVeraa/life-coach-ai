# 🗄️ Guía de Migración de Base de Datos

## Resumen

Se migró el esquema de base de datos de Supabase al nuevo diseño unificado (`002_full_schema.sql`).

---

## ⚡ Pasos para aplicar la migración en Supabase

1. Abre el **Supabase SQL Editor** del proyecto.
2. Crea una **New query**.
3. Copia TODO el contenido de:
   ```
   supabase/migrations/002_full_schema.sql
   ```
4. Presiona **Run**.
5. Verifica que no haya errores en la consola.

---

## 📋 Cambios en el esquema

| Tabla                 | Descripción                                        | Novedad |
|-----------------------|----------------------------------------------------|---------|
| `user_profiles`       | Perfil de usuario (vía trigger de auth)            | -       |
| `tasks`               | Tareas/to-dos del usuario                          | -       |
| `habits`              | Hábitos recurrentes del usuario                    | ✅      |
| `habit_logs`          | Registro diario de cumplimiento de hábitos         | ✅      |
| `sleep_records`       | Registros de sueño diario                          | ✅      |
| `coach_conversations` | Historial de conversaciones del coach AI           | ✅      |
| `audit_sessions`      | Sesiones de auditoría (focus/distractions)         | ✅      |
| `distractions`        | Distractiones registradas                          | ✅      |
| `university_semesters`| Semestre universitario                             | ✅      |
| `subjects`            | Materias del semestre                              | ✅      |
| `subject_schedules`   | Horarios de clases                                 | ✅      |
| `sync_metadata`       | Metadatos de sincronización                        | -       |

---

## 🔒 Row Level Security (RLS)

Todas las tablas tienen **RLS habilitado**. Cada usuario solo puede ver/modificar sus propios registros (filtrados por `user_id`).

La tabla especial `subject_schedules` no tiene `user_id` directo, pero tiene una política que verifica el `user_id` vía la tabla `subjects`.

---

## 🔄 Trigger de autoregistro

Al crear un usuario en **Supabase Auth**, el trigger `on_auth_user_created` ejecuta la función `handle_new_user()` que crea automáticamente el registro en `user_profiles` con:

- `id`: UUID del usuario
- `email`: email del usuario
- `name`: nombre desde `raw_user_meta_data` o la parte antes del `@` del email

---

## 💻 Cambios en el código

### 1. `src/services/db/supabaseClient.ts`
- `getSupabaseClient()` ahora acepta `{ accessToken }` opcional para autenticar requests específicas.

### 2. `src/features/auth/auth.store.ts`
- Eliminado el `INSERT` manual de `user_profiles` en el signup (ya lo hace el trigger).
- En su lugar, hace un `UPDATE` para sincronizar el `name` y `email` después del signup.

### 3. `src/services/db/database.types.ts`
- Nuevos tipos TypeScript para todas las tablas del esquema.

### 4. `src/services/db/database.utils.ts`
- Clase `SupabaseTable<T>` con operaciones CRUD genéricas.
- Objeto `db` con instancias para cada tabla.

### 5. `src/services/db/index.ts`
- Punto de entrada único para importar todo desde `@/services/db`.

---

## 🚀 Cómo usar el helper de base de datos

```typescript
import { db } from '@/services/db';
import type { TaskRecord } from '@/services/db';

// Obtener todas las tareas del usuario
const tasks = await db.tasks.getAll(userId);

// Insertar una tarea nueva
const newTask: TaskRecord = {
  id: 'task_123',
  user_id: userId,
  title: 'Estudiar Matemáticas',
  description: null,
  completed: false,
  category: 'universidad',
  priority: 'high',
  frequency: 'daily',
  reminder_time: null,
  scheduled_timestamp: Date.now(),
  created_at: Date.now(),
  updated_at: Date.now(),
};

const created = await db.tasks.insert(newTask);

// Actualizar
await db.tasks.update(created.id, { completed: true });

// Eliminar
await db.tasks.delete(created.id);
```

---

## ⚠️ Notas importantes

1. **Actualmente**, las features de `health`, `coach`, `audit`, `analytics` y `agenda` guardan datos **solo en AsyncStorage** (local). La migración de base de datos prepara las tablas para futura sincronización, pero **no se ha conectado el frontend a las nuevas tablas** todavía.

2. Si vas a migrar los datos existentes de AsyncStorage a Supabase, considera hacerlo por feature y respetando las políticas de RLS (asegurando que cada registro tenga `user_id`).

3. El esquema usa `text` como clave primaria para la mayoría de tablas (no `uuid serial`), diseñado para IDs generados en el cliente.

4. `sync_metadata` ahora usa una secuencia (`sync_metadata_id_seq`) para su clave primaria numérica.

---

## ✅ Verificación post-migración

Después de ejecutar el SQL, verifica que:

1. No hay errores en el editor SQL de Supabase.
2. La tabla `user_profiles` tiene RLS activo y la política correcta.
3. El trigger `on_auth_user_created` aparece en **Database → Triggers → auth**.
4. Puedes hacer login/signup desde la app sin errores.
5. Al hacer signup, se crea automáticamente el perfil en `user_profiles`.
