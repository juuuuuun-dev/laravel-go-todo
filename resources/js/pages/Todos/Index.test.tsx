import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import Index from './Index';

type RouterOptions = { onSuccess?: () => void; onError?: (errors: Record<string, string>) => void };

const router = vi.hoisted(() => ({
    patch: vi.fn<(url: string, data: Record<string, unknown>, options: RouterOptions) => void>(),
    delete: vi.fn<(url: string, options: RouterOptions) => void>(),
}));

const form = vi.hoisted(() => ({
    errors: {} as Record<string, string>,
    processing: false,
}));

const Form = vi.hoisted(() =>
    vi.fn(
        ({ children }: { children: (props: { errors: Record<string, string>; processing: boolean }) => ReactNode }) => (
            <form>{children(form)}</form>
        ),
    ),
);

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Form,
    router,
}));

const todos = [
    { id: 1, title: '牛乳を買う', completed: false, created_at: '', updated_at: '' },
    { id: 2, title: '洗濯する', completed: true, created_at: '', updated_at: '' },
    { id: 3, title: '本を読む', completed: false, created_at: '', updated_at: '' },
];

function item(title: string) {
    const element = screen.getByText(title).closest('li');
    if (!element) throw new Error(`「${title}」の listitem が見つかりません`);
    return element;
}

beforeEach(() => {
    form.errors = {};
    form.processing = false;
    Form.mockClear();
    router.patch.mockReset();
    router.delete.mockReset();
});

describe('Todos/Index', () => {
    it('Todo一覧と残り件数を表示する', () => {
        render(<Index todos={todos} />);

        expect(screen.getByRole('heading', { name: 'Todos' })).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByText('残り 2 件')).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: '洗濯する を完了にする' })).toBeChecked();
        expect(screen.getByText('洗濯する')).toHaveClass('line-through');
    });

    it('Todoがないときは空メッセージを表示する', () => {
        render(<Index todos={[]} />);

        expect(screen.getByText('Todoはありません')).toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
        expect(screen.getByText('残り 0 件')).toBeInTheDocument();
    });

    it('フィルターで表示するTodoを切り替える', async () => {
        const user = userEvent.setup();
        render(<Index todos={todos} />);

        await user.click(screen.getByRole('button', { name: '未完了' }));
        expect(screen.getAllByRole('listitem')).toEqual([item('牛乳を買う'), item('本を読む')]);

        await user.click(screen.getByRole('button', { name: '完了' }));
        expect(screen.getAllByRole('listitem')).toEqual([item('洗濯する')]);

        await user.click(screen.getByRole('button', { name: 'すべて' }));
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
    });

    it('該当するTodoがないフィルターでは空メッセージを表示する', async () => {
        const user = userEvent.setup();
        render(<Index todos={[todos[0]]} />);

        await user.click(screen.getByRole('button', { name: '完了' }));

        expect(screen.getByText('Todoはありません')).toBeInTheDocument();
    });

    describe('追加フォーム', () => {
        it('/todos にPOSTするフォームを表示する', () => {
            render(<Index todos={todos} />);

            expect(Form.mock.lastCall?.[0]).toMatchObject({
                action: '/todos',
                method: 'post',
                resetOnSuccess: true,
                options: { preserveScroll: true },
            });
            expect(screen.getByPlaceholderText('やることを入力...')).toHaveAttribute('name', 'title');
            expect(screen.getByRole('button', { name: '追加' })).toBeEnabled();
        });

        it('バリデーションエラーを表示する', () => {
            form.errors = { title: 'タイトルは必須です' };
            render(<Index todos={todos} />);

            expect(screen.getByText('タイトルは必須です')).toBeInTheDocument();
        });

        it('送信中は追加ボタンを無効にする', () => {
            form.processing = true;
            render(<Index todos={todos} />);

            expect(screen.getByRole('button', { name: '追加' })).toBeDisabled();
        });
    });

    describe('Todoの操作', () => {
        it('チェックボックスで完了状態を切り替える', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            await user.click(screen.getByRole('checkbox', { name: '牛乳を買う を完了にする' }));
            expect(router.patch).toHaveBeenLastCalledWith('/todos/1', { completed: true }, { preserveScroll: true });

            await user.click(screen.getByRole('checkbox', { name: '洗濯する を完了にする' }));
            expect(router.patch).toHaveBeenLastCalledWith('/todos/2', { completed: false }, { preserveScroll: true });
        });

        it('削除ボタンでTodoを削除する', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('本を読む');
            await user.click(within(todo).getByRole('button', { name: '削除' }));

            expect(router.delete).toHaveBeenCalledWith('/todos/3', { preserveScroll: true });
        });
    });

    describe('Todoの編集', () => {
        it('タイトルを編集して保存する', async () => {
            router.patch.mockImplementation((_url, _data, options) => {
                options.onSuccess?.();
            });
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('牛乳を買う');
            await user.click(within(todo).getByRole('button', { name: '編集' }));

            const input = within(todo).getByRole('textbox');
            expect(input).toHaveValue('牛乳を買う');

            await user.clear(input);
            await user.type(input, '豆乳を買う');
            await user.click(within(todo).getByRole('button', { name: '保存' }));

            expect(router.patch).toHaveBeenCalledWith(
                '/todos/1',
                { title: '豆乳を買う' },
                expect.objectContaining({ preserveScroll: true }),
            );
            expect(within(todo).queryByRole('textbox')).not.toBeInTheDocument();
        });

        it('タイトルのダブルクリックで編集モードになる', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('牛乳を買う');
            await user.dblClick(within(todo).getByText('牛乳を買う'));

            expect(within(todo).getByRole('textbox')).toHaveValue('牛乳を買う');
            expect(within(todo).getByRole('button', { name: '保存' })).toBeInTheDocument();
        });

        it('保存に失敗したらエラーを表示して編集モードのままにする', async () => {
            router.patch.mockImplementation((_url, _data, options) => {
                options.onError?.({ title: 'タイトルは255文字以内です' });
            });
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('牛乳を買う');
            await user.click(within(todo).getByRole('button', { name: '編集' }));
            await user.click(within(todo).getByRole('button', { name: '保存' }));

            expect(within(todo).getByText('タイトルは255文字以内です')).toBeInTheDocument();
            expect(within(todo).getByRole('textbox')).toBeInTheDocument();
        });

        it('キャンセルすると入力とエラーを元に戻す', async () => {
            router.patch.mockImplementation((_url, _data, options) => {
                options.onError?.({ title: 'タイトルは必須です' });
            });
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('牛乳を買う');
            await user.click(within(todo).getByRole('button', { name: '編集' }));
            await user.clear(within(todo).getByRole('textbox'));
            await user.click(within(todo).getByRole('button', { name: '保存' }));
            await user.click(within(todo).getByRole('button', { name: 'キャンセル' }));

            expect(within(todo).queryByRole('textbox')).not.toBeInTheDocument();
            expect(within(todo).queryByText('タイトルは必須です')).not.toBeInTheDocument();

            await user.click(within(todo).getByRole('button', { name: '編集' }));
            expect(within(todo).getByRole('textbox')).toHaveValue('牛乳を買う');
        });

        it('Escapeキーで編集をキャンセルする', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const todo = item('牛乳を買う');
            await user.click(within(todo).getByRole('button', { name: '編集' }));
            await user.type(within(todo).getByRole('textbox'), '追記{Escape}');

            expect(within(todo).queryByRole('textbox')).not.toBeInTheDocument();
            expect(within(todo).getByText('牛乳を買う')).toBeInTheDocument();
            expect(router.patch).not.toHaveBeenCalled();
        });
    });
});
