import React, { useState, useEffect } from 'react';
import { analyticsApi, GlobalProgressMetrics, OverdueOnboarding, DepartmentStats, RealTimeMetrics, AssignmentAnalytics, AssignmentFilters, FilterOptions } from '../services/analyticsApi';
import Charts from './Charts';
import './AnalyticsDashboard.css';
import PageHeader from './layout/PageHeader';
import jsPDF from 'jspdf';

interface AnalyticsDashboardProps {
  user?: any;
}

const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ user }) => {
  const [globalMetrics, setGlobalMetrics] = useState<GlobalProgressMetrics | null>(null);
  const [overdueOnboardings, setOverdueOnboardings] = useState<OverdueOnboarding[]>([]);
  const [departmentStats, setDepartmentStats] = useState<Record<string, DepartmentStats>>({});
  const [realTimeMetrics, setRealTimeMetrics] = useState<RealTimeMetrics | null>(null);
  const [filteredAssignments, setFilteredAssignments] = useState<AssignmentAnalytics[]>([]);
  const [filterOptions, setFilterOptions] = useState<FilterOptions | null>(null);
  const [filters, setFilters] = useState<AssignmentFilters>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load analytics data
  useEffect(() => {
    loadAnalyticsData();
  }, []);

  const loadAnalyticsData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all analytics data
      const [summary, options] = await Promise.all([
        analyticsApi.getAnalyticsSummary(),
        analyticsApi.getFilterOptions()
      ]);

      setGlobalMetrics(summary.globalProgress);
      setOverdueOnboardings(summary.overdueOnboardings);
      setDepartmentStats(summary.departmentStats);
      setRealTimeMetrics(summary.realTimeMetrics);
      setFilterOptions(options);
      setFilteredAssignments([]);

    } catch (err: any) {
      console.error('Error loading analytics data:', err);
      setError('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = async () => {
    try {
      const assignments = await analyticsApi.getFilteredAssignments(filters);
      setFilteredAssignments(assignments);
    } catch (err: any) {
      console.error('Error applying filters:', err);
      setError('Failed to apply filters');
    }
  };

  const resetFilters = () => {
    setFilters({});
    setFilteredAssignments([]);
  };

  const generateReport = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let yPosition = 20;

    // Helper function to add text with word wrap
    const addText = (text: string, x: number, y: number, maxWidth: number, fontSize: number = 10, isBold: boolean = false) => {
      doc.setFontSize(fontSize);
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      const lines = doc.splitTextToSize(text, maxWidth);
      doc.text(lines, x, y);
      return y + (lines.length * (fontSize * 0.5));
    };

    // Helper function to check if we need a new page
    const checkNewPage = (requiredSpace: number = 20) => {
      if (yPosition + requiredSpace > pageHeight - 20) {
        doc.addPage();
        yPosition = 20;
      }
    };

    // Title
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('ONBOARDING ANALYTICS REPORT', pageWidth / 2, yPosition, { align: 'center' });
    yPosition += 15;

    // Report Information
    const reportDate = new Date().toLocaleString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${reportDate}`, 20, yPosition);
    yPosition += 7;
    doc.text(`Last Data Update: ${realTimeMetrics ? formatDate(realTimeMetrics.lastUpdated) : 'N/A'}`, 20, yPosition);
    yPosition += 7;
    doc.text('Report Type: Comprehensive Analytics Summary', 20, yPosition);
    yPosition += 15;

    // Executive Summary
    checkNewPage(40);
    yPosition = addText('EXECUTIVE SUMMARY', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;
    yPosition = addText('This report provides a comprehensive analysis of the onboarding process across the organization, including assignment progress, departmental performance, real-time activity metrics, and overdue assignments requiring attention.', 20, yPosition, pageWidth - 40, 10);
    yPosition += 10;

    // Section 1: Global Progress Metrics
    checkNewPage(80);
    yPosition = addText('SECTION 1: GLOBAL PROGRESS METRICS', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    yPosition = addText('Overall Assignment Statistics', 20, yPosition, pageWidth - 40, 12, true);
    yPosition += 3;
    yPosition = addText(`• Total Assignments: ${globalMetrics?.totalAssignments || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Completed Assignments: ${globalMetrics?.completedAssignments || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• In Progress Assignments: ${globalMetrics?.inProgressAssignments || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Overdue Assignments: ${globalMetrics?.overdueAssignments || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Waiting Assignments: ${globalMetrics?.waitingAssignments || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 10;

    yPosition = addText('Completion Rates', 20, yPosition, pageWidth - 40, 12, true);
    yPosition += 3;
    yPosition = addText(`• Overall Completion Rate: ${globalMetrics ? ((globalMetrics.completedAssignments / globalMetrics.totalAssignments) * 100).toFixed(1) : 0}%`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Average Completion Percentage: ${globalMetrics?.averageCompletionPercentage.toFixed(1) || 0}%`, 25, yPosition, pageWidth - 50);
    yPosition += 10;

    // Section 2: Real-Time Activity Metrics
    checkNewPage(40);
    yPosition = addText('SECTION 2: REAL-TIME ACTIVITY METRICS', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    yPosition = addText('Current Activity Indicators', 20, yPosition, pageWidth - 40, 12, true);
    yPosition += 3;
    yPosition = addText(`• Active Users Today: ${realTimeMetrics?.activeUsersToday || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Assignments Created This Week: ${realTimeMetrics?.assignmentsCreatedThisWeek || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 5;
    yPosition = addText(`• Checklists Completed Today: ${realTimeMetrics?.checklistsCompletedToday || 0}`, 25, yPosition, pageWidth - 50);
    yPosition += 10;

    // Section 3: Departmental Performance Analysis
    checkNewPage(100);
    yPosition = addText('SECTION 3: DEPARTMENTAL PERFORMANCE ANALYSIS', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    Object.entries(departmentStats).forEach(([dept, stats], index) => {
      checkNewPage(30);
      yPosition = addText(`${index + 1}. ${dept}`, 20, yPosition, pageWidth - 40, 12, true);
      yPosition += 3;
      yPosition = addText(`Total Assignments: ${stats.totalAssignments}`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`Completed: ${stats.completedAssignments} (${((stats.completedAssignments / stats.totalAssignments) * 100).toFixed(1)}%)`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`Overdue: ${stats.overdueAssignments} (${((stats.overdueAssignments / stats.totalAssignments) * 100).toFixed(1)}%)`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`Average Completion Rate: ${stats.averageCompletion.toFixed(1)}%`, 25, yPosition, pageWidth - 50);
      yPosition += 5;

      const performance = stats.averageCompletion >= 80 ? 'Excellent' : stats.averageCompletion >= 60 ? 'Good' : stats.averageCompletion >= 40 ? 'Needs Improvement' : 'Critical';
      yPosition = addText(`Performance Assessment: ${performance}`, 25, yPosition, pageWidth - 50);
      yPosition += 10;
    });

    // Section 4: Overdue Assignments
    checkNewPage(80);
    yPosition = addText('SECTION 4: OVERDUE ASSIGNMENTS - CRITICAL ATTENTION REQUIRED', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    if (overdueOnboardings.length === 0) {
      yPosition = addText('✓ No overdue assignments detected. All onboarding processes are on schedule.', 20, yPosition, pageWidth - 40);
    } else {
      yPosition = addText(`Total Overdue Assignments: ${overdueOnboardings.length}`, 20, yPosition, pageWidth - 40);
      yPosition += 10;

      overdueOnboardings.forEach((overdue, index) => {
        checkNewPage(35);
        yPosition = addText(`${index + 1}. ${overdue.collaboratorName}`, 20, yPosition, pageWidth - 40, 11, true);
        yPosition += 3;
        yPosition = addText(`Department: ${overdue.department || 'N/A'}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Original Due Date: ${formatDate(overdue.dueDate)}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Days Overdue: ${overdue.daysOverdue} day${overdue.daysOverdue > 1 ? 's' : ''}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Current Progress: ${overdue.completionPercentage.toFixed(1)}%`, 25, yPosition, pageWidth - 50);
        yPosition += 5;

        const priority = overdue.daysOverdue > 30 ? 'HIGH' : overdue.daysOverdue > 14 ? 'MEDIUM' : 'LOW';
        yPosition = addText(`Priority Level: ${priority}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;

        const action = overdue.daysOverdue > 30 ? 'Immediate intervention recommended' : 'Follow-up with collaborator and manager';
        yPosition = addText(`Action Required: ${action}`, 25, yPosition, pageWidth - 50);
        yPosition += 10;
      });

      checkNewPage(30);
      yPosition = addText('Recommendations:', 20, yPosition, pageWidth - 40, 11, true);
      yPosition += 3;
      yPosition = addText('• Review overdue assignments with respective managers', 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText('• Identify bottlenecks in the onboarding process', 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText('• Provide additional support to struggling collaborators', 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText('• Consider adjusting timelines if necessary', 25, yPosition, pageWidth - 50);
    }

    // Section 5: Filtered Assignments
    checkNewPage(60);
    yPosition = addText('SECTION 5: FILTERED ASSIGNMENTS ANALYSIS', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    if (filteredAssignments.length === 0) {
      yPosition = addText('No filters currently applied. This section shows detailed analysis when specific filters are applied (by status, department, or collaborator).', 20, yPosition, pageWidth - 40);
      yPosition += 5;
      yPosition = addText('To generate a filtered report, apply filters using the filter controls above.', 20, yPosition, pageWidth - 40);
    } else {
      yPosition = addText(`Filtered Results: ${filteredAssignments.length} assignment${filteredAssignments.length > 1 ? 's' : ''}`, 20, yPosition, pageWidth - 40);
      yPosition += 10;

      filteredAssignments.forEach((assignment, index) => {
        checkNewPage(30);
        yPosition = addText(`${index + 1}. ${assignment.collaboratorName}`, 20, yPosition, pageWidth - 40, 11, true);
        yPosition += 3;
        yPosition = addText(`Department: ${assignment.department || 'N/A'}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Status: ${assignment.status}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Start Date: ${formatDate(assignment.startDate)}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Due Date: ${formatDate(assignment.dueDate)}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Total Checklists: ${assignment.totalChecklists}`, 25, yPosition, pageWidth - 50);
        yPosition += 5;
        yPosition = addText(`Completion Progress: ${assignment.completionPercentage.toFixed(1)}%`, 25, yPosition, pageWidth - 50);
        yPosition += 10;
      });

      checkNewPage(30);
      yPosition = addText('Filtered Analysis Summary:', 20, yPosition, pageWidth - 40, 11, true);
      yPosition += 3;
      yPosition = addText(`Total assignments in filter: ${filteredAssignments.length}`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      const avgCompletion = (filteredAssignments.reduce((sum, a) => sum + a.completionPercentage, 0) / filteredAssignments.length).toFixed(1);
      yPosition = addText(`Average completion rate: ${avgCompletion}%`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`High performers (≥80%): ${filteredAssignments.filter(a => a.completionPercentage >= 80).length}`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`Needs attention (60-79%): ${filteredAssignments.filter(a => a.completionPercentage >= 60 && a.completionPercentage < 80).length}`, 25, yPosition, pageWidth - 50);
      yPosition += 5;
      yPosition = addText(`At risk (<60%): ${filteredAssignments.filter(a => a.completionPercentage < 60).length}`, 25, yPosition, pageWidth - 50);
    }

    // Section 6: Key Insights and Recommendations
    checkNewPage(60);
    yPosition = addText('SECTION 6: KEY INSIGHTS AND RECOMMENDATIONS', 20, yPosition, pageWidth - 40, 14, true);
    yPosition += 5;

    yPosition = addText('Overall Performance Assessment', 20, yPosition, pageWidth - 40, 12, true);
    yPosition += 3;
    const assessment = globalMetrics?.averageCompletionPercentage && globalMetrics.averageCompletionPercentage >= 70 ?
      '✓ The onboarding process is performing well with a healthy completion rate.' :
      '○ The onboarding process shows room for improvement in completion rates.';
    yPosition = addText(assessment, 20, yPosition, pageWidth - 40);
    yPosition += 10;

    const overdueAssessment = overdueOnboardings.length > 0 ?
      `⚠ ${overdueOnboardings.length} assignment${overdueOnboardings.length > 1 ? 's are' : ' is'} overdue and requires immediate attention.` :
      '✓ No overdue assignments indicate good timeline management.';
    yPosition = addText(overdueAssessment, 20, yPosition, pageWidth - 40);
    yPosition += 10;

    yPosition = addText('Strategic Recommendations', 20, yPosition, pageWidth - 40, 12, true);
    yPosition += 3;
    yPosition = addText('1. Monitor departments with lower completion rates and provide targeted support', 20, yPosition, pageWidth - 40);
    yPosition += 5;
    yPosition = addText('2. Review and optimize onboarding processes for consistently underperforming areas', 20, yPosition, pageWidth - 40);
    yPosition += 5;
    yPosition = addText('3. Implement early warning systems for assignments at risk of becoming overdue', 20, yPosition, pageWidth - 40);
    yPosition += 5;
    yPosition = addText('4. Regular review meetings with managers to discuss progress and challenges', 20, yPosition, pageWidth - 40);
    yPosition += 5;
    yPosition = addText('5. Consider resource allocation based on departmental workload and performance', 20, yPosition, pageWidth - 40);

    // Footer
    checkNewPage(40);
    yPosition = pageHeight - 30;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('This report was automatically generated by the Onboarding Platform Analytics System.', 20, yPosition);
    yPosition += 5;
    doc.text(`Report ID: ${Date.now()}`, 20, yPosition);
    yPosition += 5;
    doc.text('Generated by: Onboarding Analytics Dashboard', 20, yPosition);
    yPosition += 5;
    doc.text('Classification: Internal Use Only', 20, yPosition);

    // Save the PDF
    doc.save(`onboarding-analytics-report-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'TERMINE': return '#10b981';
      case 'EN_COURS': return '#3b82f6';
      case 'EN_RETARD': return '#ef4444';
      case 'EN_ATTENTE': return '#f59e0b';
      case 'EN_PAUSE': return '#8b5cf6';
      case 'ANNULE': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getCompletionColor = (percentage: number) => {
    if (percentage >= 80) return '#10b981';
    if (percentage >= 60) return '#3b82f6';
    if (percentage >= 40) return '#f59e0b';
    return '#ef4444';
  };

  // Prepare chart data
  const getProgressChartData = () => {
    if (!globalMetrics) return null;
    
    return {
      labels: ['Terminées', 'En Cours', 'En Retard', 'En Attente'],
      datasets: [{
        label: 'Assignations par statut',
        data: [
          globalMetrics.completedAssignments,
          globalMetrics.inProgressAssignments,
          globalMetrics.overdueAssignments,
          globalMetrics.waitingAssignments
        ],
        backgroundColor: [
          'rgba(16, 185, 129, 0.8)',
          'rgba(59, 130, 246, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(139, 92, 246, 0.8)'
        ],
        borderColor: [
          'rgba(16, 185, 129, 1)',
          'rgba(59, 130, 246, 1)',
          'rgba(239, 68, 68, 1)',
          'rgba(139, 92, 246, 1)'
        ],
        borderWidth: 2
      }]
    };
  };

  const getDepartmentChartData = () => {
    if (!departmentStats || Object.keys(departmentStats).length === 0) return null;
    
    const departments = Object.keys(departmentStats);
    const completionRates = departments.map(dept => departmentStats[dept].averageCompletion);
    
    return {
      labels: departments,
      datasets: [{
        label: 'Taux de complétion moyen (%)',
        data: completionRates,
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        borderColor: 'rgba(59, 130, 246, 1)',
        borderWidth: 2,
        tension: 0.4
      }]
    };
  };

  const getOverdueTrendData = () => {
    if (!overdueOnboardings || overdueOnboardings.length === 0) return null;
    
    // Group overdue by days overdue ranges
    const ranges = {
      '1-7 jours': 0,
      '8-14 jours': 0,
      '15-30 jours': 0,
      '30+ jours': 0
    };
    
    overdueOnboardings.forEach(overdue => {
      if (overdue.daysOverdue <= 7) ranges['1-7 jours']++;
      else if (overdue.daysOverdue <= 14) ranges['8-14 jours']++;
      else if (overdue.daysOverdue <= 30) ranges['15-30 jours']++;
      else ranges['30+ jours']++;
    });
    
    return {
      labels: Object.keys(ranges),
      datasets: [{
        label: 'Nombre d\'assignations en retard',
        data: Object.values(ranges),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgba(239, 68, 68, 1)',
        borderWidth: 2
      }]
    };
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="loading">Loading analytics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-container">
        <div className="error-message">Error: {error}</div>
        <button onClick={loadAnalyticsData} className="btn btn-primary btn-sm">Retry</button>
      </div>
    );
  }

  return (
    <div className="analytics-dashboard">
      <PageHeader
        title="Analytique"
        subtitle={
          realTimeMetrics
            ? `Dernière mise à jour : ${formatDate(realTimeMetrics.lastUpdated)}`
            : 'Indicateurs de progression des assignations'
        }
        actions={
          <button onClick={generateReport} className="btn btn-primary btn-sm">
            📄 Generate Report
          </button>
        }
      />

      {/* Global Progress Metrics */}
      <div className="metrics-grid">
        <div className="metric-card total">
          <h3>Total des Assignations</h3>
          <div className="metric-value">{globalMetrics?.totalAssignments || 0}</div>
        </div>
        <div className="metric-card completed">
          <h3>Terminées</h3>
          <div className="metric-value">{globalMetrics?.completedAssignments || 0}</div>
          <div className="metric-percentage">
            {globalMetrics ? ((globalMetrics.completedAssignments / globalMetrics.totalAssignments) * 100).toFixed(1) : 0}%
          </div>
        </div>
        <div className="metric-card in-progress">
          <h3>En Cours</h3>
          <div className="metric-value">{globalMetrics?.inProgressAssignments || 0}</div>
        </div>
        <div className="metric-card overdue">
          <h3>En Retard</h3>
          <div className="metric-value">{globalMetrics?.overdueAssignments || 0}</div>
        </div>
        <div className="metric-card waiting">
          <h3>En Attente</h3>
          <div className="metric-value">{globalMetrics?.waitingAssignments || 0}</div>
        </div>
        <div className="metric-card completion">
          <h3>Taux d'Achèvement Moyen</h3>
          <div className="metric-value">{globalMetrics?.averageCompletionPercentage.toFixed(1) || 0}%</div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="chart-grid">
        {getProgressChartData() && (
          <div className="chart-container">
            <Charts 
              type="doughnut" 
              data={getProgressChartData()} 
              title="Répartition des assignations"
              height={350}
            />
          </div>
        )}
        
        {getDepartmentChartData() && (
          <div className="chart-container">
            <Charts 
              type="bar" 
              data={getDepartmentChartData()} 
              title="Taux de complétion par département"
              height={350}
            />
          </div>
        )}
        
        {getOverdueTrendData() && (
          <div className="chart-container">
            <Charts 
              type="bar" 
              data={getOverdueTrendData()} 
              title="Assignations en retard par période"
              height={350}
            />
          </div>
        )}
      </div>

      {/* Real-time Metrics */}
      <div className="realtime-section">
        <h2>Données Temps Réel</h2>
        <div className="realtime-grid">
          <div className="realtime-card">
            <h3>Utilisateurs Actifs Aujourd'hui</h3>
            <div className="realtime-value">{realTimeMetrics?.activeUsersToday || 0}</div>
          </div>
          <div className="realtime-card">
            <h3>Assignations Créées Cette Semaine</h3>
            <div className="realtime-value">{realTimeMetrics?.assignmentsCreatedThisWeek || 0}</div>
          </div>
          <div className="realtime-card">
            <h3>Checklists Terminées Aujourd'hui</h3>
            <div className="realtime-value">{realTimeMetrics?.checklistsCompletedToday || 0}</div>
          </div>
        </div>
      </div>

      {/* Overdue Onboardings */}
      <div className="overdue-section">
        <h2>Identification des Onboardings en Retard</h2>
        {overdueOnboardings.length === 0 ? (
          <div className="no-overdue">Aucun onboarding en retard</div>
        ) : (
          <div className="overdue-table">
            <table>
              <thead>
                <tr>
                  <th>Collaborateur</th>
                  <th>Département</th>
                  <th>Date d'échéance</th>
                  <th>Jours de retard</th>
                  <th>Progression</th>
                </tr>
              </thead>
              <tbody>
                {overdueOnboardings.map((overdue) => (
                  <tr key={overdue.assignmentId}>
                    <td>{overdue.collaboratorName}</td>
                    <td>{overdue.department || 'N/A'}</td>
                    <td>{formatDate(overdue.dueDate)}</td>
                    <td className="overdue-days">{overdue.daysOverdue}</td>
                    <td>
                      <div className="progress-bar">
                        <div 
                          className="progress-fill" 
                          style={{ 
                            width: `${overdue.completionPercentage}%`,
                            backgroundColor: getCompletionColor(overdue.completionPercentage)
                          }}
                        />
                        <span className="progress-text">{overdue.completionPercentage.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Department Statistics */}
      <div className="department-section">
        <h2>Statistiques par Département</h2>
        <div className="department-grid">
          {Object.entries(departmentStats).map(([dept, stats]) => (
            <div key={dept} className="department-card">
              <h3>{dept}</h3>
              <div className="dept-stats">
                <div className="dept-stat">
                  <span className="label">Total:</span>
                  <span className="value">{stats.totalAssignments}</span>
                </div>
                <div className="dept-stat">
                  <span className="label">Terminées:</span>
                  <span className="value completed">{stats.completedAssignments}</span>
                </div>
                <div className="dept-stat">
                  <span className="label">En retard:</span>
                  <span className="value overdue">{stats.overdueAssignments}</span>
                </div>
                <div className="dept-stat">
                  <span className="label">Progression moyenne:</span>
                  <span className="value">{stats.averageCompletion.toFixed(1)}%</span>
                </div>
              </div>
              <div className="dept-progress">
                <div 
                  className="dept-progress-fill" 
                  style={{ 
                    width: `${stats.averageCompletion}%`,
                    backgroundColor: getCompletionColor(stats.averageCompletion)
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filters and Filtered Assignments */}
      <div
        className={
          filteredAssignments.length > 0
            ? 'filters-section filters-section--has-results'
            : 'filters-section'
        }
      >
        <h2>Filtres par Statut, Département, Collaborateur</h2>
        <div className="filters-container">
          <div className="filter-row">
            <div className="filter-group">
              <label>Statut:</label>
              <select 
                multiple 
                value={filters.status || []}
                onChange={(e) => setFilters({
                  ...filters,
                  status: Array.from(e.target.selectedOptions, option => option.value)
                })}
              >
                {filterOptions?.statusOptions.map(status => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Département:</label>
              <select 
                value={filters.department || ''}
                onChange={(e) => setFilters({
                  ...filters,
                  department: e.target.value || undefined
                })}
              >
                <option value="">Tous les départements</option>
                {filterOptions?.departmentOptions.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Collaborateur:</label>
              <select 
                value={filters.collaboratorId || ''}
                onChange={(e) => setFilters({
                  ...filters,
                  collaboratorId: e.target.value ? parseInt(e.target.value) : undefined
                })}
              >
                <option value="">Tous les collaborateurs</option>
                {filterOptions?.collaboratorOptions.map(collab => (
                  <option key={collab.id} value={collab.id}>
                    {collab.name} ({collab.department})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="filter-actions">
            <button onClick={applyFilters} className="btn btn-primary btn-sm">Appliquer les filtres</button>
            <button onClick={resetFilters} className="btn btn-secondary btn-sm">Réinitialiser</button>
          </div>
        </div>

        {/* Filtered Results */}
        {filteredAssignments.length > 0 && (
          <div className="filtered-results">
            <h3>Résultats ({filteredAssignments.length})</h3>
            <ul className="filter-result-cards" role="list">
              {filteredAssignments.map((assignment) => (
                <li key={assignment.assignmentId} className="filter-result-card">
                  <div className="filter-result-card__head">
                    <span className="filter-result-card__name">{assignment.collaboratorName}</span>
                    <span
                      className="filter-result-card__status"
                      style={{ backgroundColor: getStatusColor(assignment.status) }}
                    >
                      {assignment.status}
                    </span>
                  </div>
                  <div className="filter-result-card__grid">
                    <div className="filter-result-card__field">
                      <span className="filter-result-card__label">Département</span>
                      <span className="filter-result-card__value">{assignment.department || 'N/A'}</span>
                    </div>
                    <div className="filter-result-card__field">
                      <span className="filter-result-card__label">Date de début</span>
                      <span className="filter-result-card__value">{formatDate(assignment.startDate)}</span>
                    </div>
                    <div className="filter-result-card__field">
                      <span className="filter-result-card__label">Date d&apos;échéance</span>
                      <span className="filter-result-card__value">{formatDate(assignment.dueDate)}</span>
                    </div>
                    <div className="filter-result-card__field">
                      <span className="filter-result-card__label">Checklists</span>
                      <span className="filter-result-card__value">{assignment.totalChecklists}</span>
                    </div>
                  </div>
                  <div className="filter-result-card__progress">
                    <span className="filter-result-card__progress-label">Progression</span>
                    <div className="filter-result-card__progress-bar">
                      <div
                        className="filter-result-card__progress-fill"
                        style={{
                          width: `${Math.min(100, Math.max(0, assignment.completionPercentage))}%`,
                          backgroundColor: getCompletionColor(assignment.completionPercentage),
                        }}
                      />
                    </div>
                    <span className="filter-result-card__progress-pct">
                      {assignment.completionPercentage.toFixed(1)}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Refresh Button */}
      <div className="refresh-section">
        <button onClick={loadAnalyticsData} className="btn btn-info btn-sm">
          🔄 Rafraîchir les données
        </button>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
