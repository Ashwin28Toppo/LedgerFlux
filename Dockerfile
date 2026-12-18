# Multi-stage parameterized Dockerfile for LedgerFlux Spring Boot services
FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

ARG MODULE_NAME

# Copy POM files first for dependency layer caching
COPY pom.xml ./pom.xml
COPY ledgerflux-common/pom.xml ./ledgerflux-common/pom.xml
COPY api-gateway/pom.xml ./api-gateway/pom.xml
COPY user-service/pom.xml ./user-service/pom.xml
COPY wallet-service/pom.xml ./wallet-service/pom.xml
COPY transaction-service/pom.xml ./transaction-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml

RUN mvn -B -pl "${MODULE_NAME}" -am dependency:go-offline

# Copy source code and package only the requested service module
COPY ledgerflux-common/src ./ledgerflux-common/src
COPY ${MODULE_NAME}/src ./${MODULE_NAME}/src

RUN mvn -B -pl "${MODULE_NAME}" -am clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

ARG MODULE_NAME

RUN addgroup -S ledgerflux && adduser -S ledgerflux -G ledgerflux \
    && apk add --no-cache wget

COPY --from=build /workspace/${MODULE_NAME}/target/*.jar /app/app.jar

USER ledgerflux
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
