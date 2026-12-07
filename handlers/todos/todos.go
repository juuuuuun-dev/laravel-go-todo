package todos

import (
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewTodo struct {
	Title string `json:"title"`
}

func (f *NewTodo) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
	)
}

type EditTodo struct {
	Title     validation.Sometimes[string] `json:"title"`
	Completed validation.Sometimes[bool]   `json:"completed"`
}

func (f *EditTodo) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
	)
}

func Index(r *web.Request) *web.Response {
	todos, err := model.Query[models.Todo]().OrderBy("completed").Latest("created_at").OrderByDesc("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Todos/Index", inertia.Props{"todos": todos})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewTodo]()
	if err != nil {
		return web.Fail(err)
	}

	todo := models.Todo{Title: form.Title}
	if err := model.Create(r, &todo); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("todos.index")
}

func Update(r *web.Request) *web.Response {
	todo, err := model.FromRoute[models.Todo](r, "todo")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[EditTodo]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &todo, db.Values{
		"title":     form.Title,
		"completed": form.Completed,
	}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("todos.index")
}

func Destroy(r *web.Request) *web.Response {
	todo, err := model.FromRoute[models.Todo](r, "todo")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &todo); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("todos.index")
}
