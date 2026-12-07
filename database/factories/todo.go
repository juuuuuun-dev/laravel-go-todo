package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

var Todo = factory.New(func(fake *factory.Faker) models.Todo {
	return models.Todo{
		Title: fake.Sentence(),
	}
})

func Completed(_ *factory.Faker, todo *models.Todo) {
	todo.Completed = true
}
