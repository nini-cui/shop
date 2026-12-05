NETWORK_NAME=shared-auth-network

restart:
	docker compose down --remove-orphans
	docker compose up --build

restart-authentik:
	docker compose -p authentik -f docker-compose.authentik.yml down --remove-orphans
	docker system prune -a -f
	docker network inspect $(NETWORK_NAME) >/dev/null 2>&1 || docker network create $(NETWORK_NAME)
	docker compose -p authentik -f docker-compose.authentik.yml up --build -d

remove-volumes:
	docker system prune -a --volumes -f

revision:
	@read -p "Enter migration description: " msg; \
	alembic revision --autogenerate -m "$$msg"

up:
	alembic upgrade head

down:
	alembic downgrade -1

format:
	ruff format .
	cd client && npx prettier --write "**/*.{js,jsx,css,json}"

rebuild-api-image:
	docker compose up -d --force-recreate api

rebuild-client-image:
	docker compose up -d --force-recreate client

db-shell:
	docker compose exec db psql -U postgres -d shop

authentik-db-shell:
	docker compose -p authentik -f docker-compose.authentik.yml exec authentik-postgresql psql -U authentik -d authentik

authentik-docker-log:
	 docker compose -p authentik -f docker-compose.authentik.yml logs --since=1m authentik-server

delete-authentik-user:
	@test -n "$(USER_ID)" || (echo "Usage: make delete-authentik-user USER_ID=22" && exit 1)
	docker compose -p authentik -f docker-compose.authentik.yml exec -T authentik-postgresql \
		psql -U authentik -d authentik \
		-v user_id="$(USER_ID)" \
		-v ON_ERROR_STOP=1 \
		< sql/delete_authentik_user.sql

delete-shop-users:
	@test -n "$(USER_IDS)" || (echo "Usage: make delete-shop-users USER_IDS='21,22,23'" && exit 1)
	docker compose exec -T db \
		psql -U postgres -d shop \
		-v user_ids="$(USER_IDS)" \
		-v ON_ERROR_STOP=1 \
		< sql/delete_shop_user.sql