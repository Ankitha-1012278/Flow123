package com.flowtrack.repository;

import com.flowtrack.model.Task;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByProjectIdOrderByOrderIndexAsc(Long projectId);

    List<Task> findBySprintIdOrderByOrderIndexAsc(Long sprintId);

    List<Task> findByAssigneeId(Long assigneeId);
    long countByColumnId(Long columnId);
    List<Task> findByColumnId(Long columnId);
    List<Task> findByProjectIdAndEnvironment(Long projectId, String environment);
    List<Task> findByProjectIdAndSprintId(Long projectId, Long sprintId);
    List<Task> findByParentTaskId(Long parentId);
    List<Task> findByReporterIdOrderByCreatedAtDesc(Long reporterId);
    List<Task> findByStatusOrderByCreatedAtDesc(String status);
    List<Task> findByStatusInOrderByCreatedAtDesc(java.util.Collection<String> statuses);
    long countByStatus(String status);

    @org.springframework.data.jpa.repository.Query("SELECT MAX(t.projectSequence) FROM Task t WHERE t.project.id = :projectId")
    Long findMaxProjectSequenceByProjectId(@org.springframework.data.repository.query.Param("projectId") Long projectId);
}
