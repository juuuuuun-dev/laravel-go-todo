package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheTodoListShowsTodos(t *testing.T) {
	client := tests.New(t)
	todo := client.Create(factories.Todo, func(todo *models.Todo) { todo.Title = "Buy milk" })

	client.Get("/todos").
		AssertOK().
		AssertInertia("Todos/Index").
		AssertProp("todos.0.id", todo.ID).
		AssertProp("todos.0.title", "Buy milk").
		AssertProp("todos.0.completed", false)
}

func TestTodosCanBeCreated(t *testing.T) {
	client := tests.New(t)

	client.Post("/todos", url.Values{"title": {"Buy milk"}}).AssertRedirect("/todos")

	client.AssertDatabaseHas("todos", db.Values{"title": "Buy milk", "completed": false})
}

func TestTodosRequireATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/todos", url.Values{"title": {""}}).AssertInvalid("title")

	client.AssertDatabaseCount("todos", 0)
}

func TestTodosCanBeCompleted(t *testing.T) {
	client := tests.New(t)
	todo := client.Create(factories.Todo, func(todo *models.Todo) { todo.Title = "Buy milk" })

	client.Patch(fmt.Sprintf("/todos/%d", todo.ID), url.Values{"completed": {"1"}}).AssertRedirect("/todos")

	client.AssertDatabaseHas("todos", db.Values{"id": todo.ID, "title": "Buy milk", "completed": true})
}

func TestTodosCanBeRenamed(t *testing.T) {
	client := tests.New(t)
	todo := client.Create(factories.Todo.State(factories.Completed))

	client.Patch(fmt.Sprintf("/todos/%d", todo.ID), url.Values{"title": {"Walk the dog"}}).AssertRedirect("/todos")

	client.AssertDatabaseHas("todos", db.Values{"id": todo.ID, "title": "Walk the dog", "completed": true})
}

func TestTodosCannotBeRenamedToBlank(t *testing.T) {
	client := tests.New(t)
	todo := client.Create(factories.Todo)

	client.Patch(fmt.Sprintf("/todos/%d", todo.ID), url.Values{"title": {""}}).AssertInvalid("title")

	client.AssertDatabaseHas("todos", db.Values{"id": todo.ID, "title": todo.Title})
}

func TestTodosCanBeDeleted(t *testing.T) {
	client := tests.New(t)
	todo := client.Create(factories.Todo)

	client.Delete(fmt.Sprintf("/todos/%d", todo.ID)).AssertRedirect("/todos")

	client.AssertModelMissing(&todo)
}

func TestUpdatingAMissingTodoReturnsNotFound(t *testing.T) {
	client := tests.New(t)

	client.Patch("/todos/999999", url.Values{"completed": {"1"}}).AssertNotFound()
}
