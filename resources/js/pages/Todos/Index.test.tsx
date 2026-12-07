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

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Form: ({
        action,
        method,
        className,
        children,
    }: {
        action: string;
        method: string;
        className?: string;
        children: (props: typeof form) => ReactNode;
    }) => (
        <form action={action} data-method={method} className={className}>
            {children(form)}
        </form>
    ),
    router,
}));

const todos = [
    { id: 1, title: '牛乳を買う', completed: false, created_at: '', updated_at: '' },
    { id: 2, title: '洗濯する', completed: true, created_at: '', updated_at: '' },
    { id: 3, title: '本を読む', completed: false, created_at: '', updated_at: '' },
];

function titles() {
    return within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('checkbox').getAttribute('aria-label'));
}

beforeEach(() => {
    form.errors = {};
    form.processing = false;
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
        expect(titles()).toEqual(['牛乳を買う を完了にする', '本を読む を完了にする']);

        await user.click(screen.getByRole('button', { name: '完了' }));
        expect(titles()).toEqual(['洗濯する を完了にする']);

        await user.click(screen.getByRole('button', { name: 'すべて' }));
        expect(titles()).toHaveLength(3);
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

            const input = screen.getByPlaceholderText('やることを入力...');
            const element = input.closest('form');
            expect(element).toHaveAttribute('action', '/todos');
            expect(element).toHaveAttribute('data-method', 'post');
            expect(input).toHaveAttribute('name', 'title');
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

            const item = screen.getByText('本を読む').closest('li')!;
            await user.click(within(item).getByRole('button', { name: '削除' }));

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

            const item = screen.getByText('牛乳を買う').closest('li')!;
            await user.click(within(item).getByRole('button', { name: '編集' }));

            const input = within(item).getByRole('textbox');
            expect(input).toHaveValue('牛乳を買う');

            await user.clear(input);
            await user.type(input, '豆乳を買う');
            await user.click(within(item).getByRole('button', { name: '保存' }));

            expect(router.patch).toHaveBeenCalledWith(
                '/todos/1',
                { title: '豆乳を買う' },
                expect.objectContaining({ preserveScroll: true }),
            );
            expect(within(item).queryByRole('textbox')).not.toBeInTheDocument();
        });

        it('タイトルのダブルクリックで編集モードになる', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const item = screen.getByText('牛乳を買う').closest('li')!;
            await user.dblClick(within(item).getByText('牛乳を買う'));

            expect(within(item).getByRole('textbox')).toHaveValue('牛乳を買う');
            expect(within(item).getByRole('button', { name: '保存' })).toBeInTheDocument();
        });

        it('保存に失敗したらエラーを表示して編集モードのままにする', async () => {
            router.patch.mockImplementation((_url, _data, options) => {
                options.onError?.({ title: 'タイトルは255文字以内です' });
            });
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const item = screen.getByText('牛乳を買う').closest('li')!;
            await user.click(within(item).getByRole('button', { name: '編集' }));
            await user.click(within(item).getByRole('button', { name: '保存' }));

            expect(within(item).getByText('タイトルは255文字以内です')).toBeInTheDocument();
            expect(within(item).getByRole('textbox')).toBeInTheDocument();
        });

        it('キャンセルすると入力とエラーを元に戻す', async () => {
            router.patch.mockImplementation((_url, _data, options) => {
                options.onError?.({ title: 'タイトルは必須です' });
            });
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const item = screen.getByText('牛乳を買う').closest('li')!;
            await user.click(within(item).getByRole('button', { name: '編集' }));
            await user.clear(within(item).getByRole('textbox'));
            await user.click(within(item).getByRole('button', { name: '保存' }));
            await user.click(within(item).getByRole('button', { name: 'キャンセル' }));

            expect(within(item).queryByRole('textbox')).not.toBeInTheDocument();
            expect(within(item).queryByText('タイトルは必須です')).not.toBeInTheDocument();

            await user.click(within(item).getByRole('button', { name: '編集' }));
            expect(within(item).getByRole('textbox')).toHaveValue('牛乳を買う');
        });

        it('Escapeキーで編集をキャンセルする', async () => {
            const user = userEvent.setup();
            render(<Index todos={todos} />);

            const item = screen.getByText('牛乳を買う').closest('li')!;
            await user.click(within(item).getByRole('button', { name: '編集' }));
            await user.type(within(item).getByRole('textbox'), '追記{Escape}');

            expect(within(item).queryByRole('textbox')).not.toBeInTheDocument();
            expect(within(item).getByText('牛乳を買う')).toBeInTheDocument();
            expect(router.patch).not.toHaveBeenCalled();
        });
    });
});
