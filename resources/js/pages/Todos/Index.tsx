import { Form, Head, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';

interface Todo {
    id: number;
    title: string;
    completed: boolean;
    created_at: string;
    updated_at: string;
}

interface Props {
    todos: Todo[];
}

type Filter = 'all' | 'active' | 'completed';

const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'すべて' },
    { value: 'active', label: '未完了' },
    { value: 'completed', label: '完了' },
];

export default function Index({ todos }: Props) {
    const [filter, setFilter] = useState<Filter>('all');

    const visible = todos.filter((todo) => {
        if (filter === 'active') return !todo.completed;
        if (filter === 'completed') return todo.completed;
        return true;
    });
    const remaining = todos.filter((todo) => !todo.completed).length;

    return (
        <>
            <Head title="Todos" />

            <div className="min-h-screen bg-[#FDFDFC] px-6 py-16 text-[#1b1b18]">
                <main className="mx-auto flex max-w-xl flex-col gap-6">
                    <h1 className="text-2xl font-semibold">Todos</h1>

                    <Form
                        action="/todos"
                        method="post"
                        resetOnSuccess
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-1"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="flex gap-2">
                                    <input
                                        name="title"
                                        placeholder="やることを入力..."
                                        autoFocus
                                        className="grow rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
                                    />
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="rounded-md bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-700 disabled:opacity-50"
                                    >
                                        追加
                                    </button>
                                </div>
                                {errors.title && <p className="text-sm text-red-600">{errors.title}</p>}
                            </>
                        )}
                    </Form>

                    <div className="flex items-center justify-between text-sm text-gray-500">
                        <span>残り {remaining} 件</span>
                        <div className="flex gap-1">
                            {filters.map(({ value, label }) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setFilter(value)}
                                    className={`rounded-md px-3 py-1 ${filter === value ? 'bg-gray-900 text-white' : 'hover:bg-gray-100'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {visible.length === 0 ? (
                        <p className="py-8 text-center text-sm text-gray-400">Todoはありません</p>
                    ) : (
                        <ul className="divide-y divide-gray-200 rounded-md border border-gray-200 bg-white">
                            {visible.map((todo) => (
                                <TodoItem key={todo.id} todo={todo} />
                            ))}
                        </ul>
                    )}
                </main>
            </div>
        </>
    );
}

function TodoItem({ todo }: { todo: Todo }) {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(todo.title);
    const [error, setError] = useState<string>();

    const toggle = () => {
        router.patch(`/todos/${todo.id}`, { completed: !todo.completed }, { preserveScroll: true });
    };

    const destroy = () => {
        router.delete(`/todos/${todo.id}`, { preserveScroll: true });
    };

    const save = (event: FormEvent) => {
        event.preventDefault();

        router.patch(
            `/todos/${todo.id}`,
            { title },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditing(false);
                    setError(undefined);
                },
                onError: (errors) => setError(errors.title),
            },
        );
    };

    const cancel = () => {
        setTitle(todo.title);
        setError(undefined);
        setEditing(false);
    };

    return (
        <li className="flex flex-col gap-1 px-4 py-3">
            <div className="flex items-center gap-3">
                <input
                    type="checkbox"
                    checked={todo.completed}
                    onChange={toggle}
                    aria-label={`${todo.title} を完了にする`}
                    className="size-4 shrink-0 accent-gray-900"
                />

                {editing ? (
                    <form onSubmit={save} className="flex grow gap-2">
                        <input
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            onKeyDown={(event) => event.key === 'Escape' && cancel()}
                            autoFocus
                            className="grow rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-gray-900 focus:outline-none"
                        />
                        <button type="submit" className="text-sm text-gray-700 hover:underline">
                            保存
                        </button>
                        <button type="button" onClick={cancel} className="text-sm text-gray-400 hover:underline">
                            キャンセル
                        </button>
                    </form>
                ) : (
                    <>
                        <span
                            onDoubleClick={() => setEditing(true)}
                            className={`grow text-sm ${todo.completed ? 'text-gray-400 line-through' : ''}`}
                        >
                            {todo.title}
                        </span>
                        <button
                            type="button"
                            onClick={() => setEditing(true)}
                            className="text-sm text-gray-500 hover:underline"
                        >
                            編集
                        </button>
                        <button type="button" onClick={destroy} className="text-sm text-red-600 hover:underline">
                            削除
                        </button>
                    </>
                )}
            </div>
            {error && <p className="pl-7 text-sm text-red-600">{error}</p>}
        </li>
    );
}
