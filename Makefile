

eq = $(if $(or $(1),$(2)),$(and $(findstring $(1),$(2)),\
                                $(findstring $(2),$(1))),1)




down: docker.down


up: docker.up



docker.down:
	-docker compose down --rmi=local -v


docker.up: docker.down
	docker compose up --build $(if $(call eq,$(background),yes),-d)
ifeq ($(background),yes)
ifeq ($(log),yes)
	docker compose logs -f
endif
endif



.PHONY: down up \
        docker.down docker.up
