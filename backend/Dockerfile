FROM maven:3.9.9-eclipse-temurin-22 AS build

WORKDIR /app
COPY pom.xml .
COPY src ./src
# Retry transient Maven Central failures (e.g. temporary 404/network errors on CI).
RUN for attempt in 1 2 3 4 5; do \
      echo "Maven build attempt ${attempt}/5"; \
      mvn -B -ntp package -DskipTests && exit 0; \
      echo "Maven build failed (attempt ${attempt}/5), retrying..."; \
      sleep $((attempt * 5)); \
    done; \
    exit 1

FROM eclipse-temurin:22-jdk

WORKDIR /app
COPY --from=build /app/target/hotel-manager-backend-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
